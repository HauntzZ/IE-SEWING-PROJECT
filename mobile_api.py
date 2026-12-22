"""Bearer-token API for the native IE Sewing Android client."""
from datetime import datetime
import os

from flask import Blueprint, current_app, g, jsonify, request, session

from app import (
    WIB, _get_supabase_profile_by_auth_user, _supabase_json_request,
    _supabase_login_email, _supabase_rest, _verify_supabase_password,
    apply_daily_output_inputs, build_live_pulse_payload, load_excel_dashboard,
    parse_daily_performance_workbook,
)

mobile_api = Blueprint("mobile_api", __name__)
_RESTORE_KEYS = ("supabase_access_token", "user_id", "username", "user_email", "user_role")


def _headers(token=None):
    key = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")
    if not key:
        raise RuntimeError("Supabase Auth configuration is incomplete")
    return {"apikey": key, "Authorization": f"Bearer {token or key}", "Content-Type": "application/json"}


def _profile_for_token(token):
    base = os.environ.get("SUPABASE_URL", "").rstrip("/")
    if not base:
        raise RuntimeError("Supabase Auth configuration is incomplete")
    identity = _supabase_json_request(f"{base}/auth/v1/user", _headers(token))
    user_id = identity.get("id")
    if not user_id:
        raise RuntimeError("Invalid access token")
    profile = _get_supabase_profile_by_auth_user(user_id, token)
    if not profile:
        raise RuntimeError("IE Sewing profile not found")
    return profile


@mobile_api.before_request
def authenticate_mobile_request():
    if request.endpoint in {"mobile_api.mobile_login", "mobile_api.mobile_refresh"}:
        return None
    auth = request.headers.get("Authorization", "")
    token = auth[7:].strip() if auth.lower().startswith("bearer ") else ""
    if not token:
        return jsonify({"ok": False, "error": "Token login diperlukan."}), 401
    try:
        profile = _profile_for_token(token)
    except Exception:
        return jsonify({"ok": False, "error": "Sesi tidak valid atau kedaluwarsa. Silakan login kembali."}), 401

    g.mobile_restore = {key: session.get(key) for key in _RESTORE_KEYS}
    g.mobile_restore_present = {key: key in session for key in _RESTORE_KEYS}
    session["supabase_access_token"] = token
    session["user_id"] = profile.get("id")
    session["username"] = profile.get("username")
    session["user_email"] = profile.get("email")
    session["user_role"] = profile.get("role")
    g.mobile_profile = profile


@mobile_api.after_request
def restore_browser_session(response):
    restore = getattr(g, "mobile_restore", None)
    if restore is not None:
        for key, existed in g.mobile_restore_present.items():
            if existed:
                session[key] = restore[key]
            else:
                session.pop(key, None)
    return response


def _require_roles(*roles):
    if (getattr(g, "mobile_profile", {}) or {}).get("role") not in roles:
        return jsonify({"ok": False, "error": "Akun tidak memiliki izin untuk tindakan ini."}), 403
    return None


@mobile_api.post("/api/mobile/login")
def mobile_login():
    body = request.get_json(silent=True) or {}
    username = str(body.get("username") or "").strip()
    password = str(body.get("password") or "")
    if not username or not password:
        return jsonify({"ok": False, "error": "Username dan password wajib diisi."}), 400
    try:
        auth_user = _verify_supabase_password(_supabase_login_email(username), password)
        token = auth_user.get("access_token")
        profile = _get_supabase_profile_by_auth_user(auth_user.get("user", {}).get("id", ""), token)
        if not token or not profile:
            return jsonify({"ok": False, "error": "Profil IE Sewing tidak ditemukan. Hubungi Admin."}), 403
        return jsonify({
            "ok": True, "access_token": token, "refresh_token": auth_user.get("refresh_token"),
            "expires_in": auth_user.get("expires_in", 3600),
            "user": {"id": profile.get("id"), "username": profile.get("username"),
                     "email": profile.get("email"), "role": profile.get("role")},
        })
    except Exception:
        current_app.logger.exception("Mobile login failed")
        return jsonify({"ok": False, "error": "Username atau password salah, atau layanan login tidak tersedia."}), 401


@mobile_api.post("/api/mobile/refresh")
def mobile_refresh():
    body = request.get_json(silent=True) or {}
    refresh_token = str(body.get("refresh_token") or "").strip()
    base = os.environ.get("SUPABASE_URL", "").rstrip("/")
    if not refresh_token or not base:
        return jsonify({"ok": False, "error": "Refresh token tidak tersedia."}), 401
    try:
        result = _supabase_json_request(
            f"{base}/auth/v1/token?grant_type=refresh_token", _headers(),
            {"refresh_token": refresh_token},
        )
        token = result.get("access_token")
        profile = _get_supabase_profile_by_auth_user(result.get("user", {}).get("id", ""), token)
        if not token or not profile:
            raise RuntimeError("Session refresh failed")
        return jsonify({"ok": True, "access_token": token,
                        "refresh_token": result.get("refresh_token", refresh_token),
                        "expires_in": result.get("expires_in", 3600),
                        "user": {"id": profile.get("id"), "username": profile.get("username"),
                                 "email": profile.get("email"), "role": profile.get("role")}})
    except Exception:
        return jsonify({"ok": False, "error": "Sesi berakhir. Silakan login kembali."}), 401


@mobile_api.get("/api/mobile/me")
def mobile_me():
    return jsonify({"ok": True, "user": g.mobile_profile})


@mobile_api.get("/api/mobile/dashboard")
def mobile_dashboard():
    return jsonify({"ok": True, "data": apply_daily_output_inputs(load_excel_dashboard())})


@mobile_api.get("/api/mobile/monitoring")
def mobile_monitoring():
    return jsonify({"ok": True, "data": build_live_pulse_payload(request.args.get("date"))})


@mobile_api.get("/api/mobile/weekly-performance")
def mobile_weekly_performance():
    from weekly_performance import _weekly_payload
    return jsonify({"ok": True, "data": _weekly_payload(request.args.get("month"))})


@mobile_api.get("/api/mobile/weekly-shipment")
def mobile_weekly_shipment():
    rows = _supabase_rest("weekly_shipment_data", query="select=*&order=week_no.asc") or []
    settings = _supabase_rest("weekly_shipment_settings", query="select=*&id=eq.1&limit=1") or []
    if len(rows) != 5 or len(settings) != 1:
        return jsonify({"ok": False, "error": "Data Weekly Shipment belum lengkap."}), 503
    return jsonify({"ok": True, "weeks": rows, "settings": settings[0]})


@mobile_api.get("/api/mobile/skill-matrix")
def mobile_skill_matrix():
    lines = _supabase_rest("d2_skill_matrix_lines", query="select=line_code,is_active&order=line_code.asc") or []
    operators = _supabase_rest("d2_skill_matrix_public", query="select=id,name,process,smv,line_code,grade") or []
    return jsonify({"ok": True, "lines": lines, "operators": operators})


@mobile_api.get("/api/mobile/daily-input")
def mobile_daily_input_info():
    denied = _require_roles("admin", "ie_input")
    if denied:
        return denied
    return jsonify({"ok": True, "message": "Daily Performance Excel upload",
                    "accepted_file": ".xlsx", "required_sheets": ["INPUT_PLAN", "INPUT_ACTUAL"]})


@mobile_api.post("/api/mobile/daily-input")
def mobile_daily_input_upload():
    denied = _require_roles("admin", "ie_input")
    if denied:
        return denied
    uploaded = request.files.get("file")
    if uploaded is None or not uploaded.filename or not uploaded.filename.lower().endswith(".xlsx"):
        return jsonify({"ok": False, "error": "Pilih file Excel .xlsx."}), 400
    try:
        rows = parse_daily_performance_workbook(uploaded.stream)
        user_id = (getattr(g, "mobile_profile", {}) or {}).get("id")
        if not user_id:
            return jsonify({"ok": False, "error": "Profil pengguna tidak valid."}), 401
        timestamp = datetime.now(WIB).isoformat()
        payload = [{**row, "created_by": user_id, "updated_at": timestamp} for row in rows]
        _supabase_rest("daily_output_excel_imports", "POST",
                       "on_conflict=production_date,line_code", payload,
                       "resolution=merge-duplicates,return=minimal")
        dates = sorted({row["production_date"] for row in rows})
        return jsonify({"ok": True, "rows": len(rows), "date_from": dates[0], "date_to": dates[-1]})
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    except Exception:
        current_app.logger.exception("Mobile daily input upload failed")
        return jsonify({"ok": False, "error": "Upload gagal disimpan ke database."}), 500

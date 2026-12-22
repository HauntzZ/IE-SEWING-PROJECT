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


@mobile_api.post("/api/mobile/monitoring")
def mobile_monitoring_save():
    denied = _require_roles("admin")
    if denied:
        return denied
    body = request.get_json(silent=True) or {}
    try:
        tanggal = str(body.get("tanggal") or datetime.now(WIB).strftime("%Y-%m-%d"))[:10]
        line_code = str(body.get("line_code") or "").strip().upper()
        shift = str(body.get("shift") or "MORNING").strip().upper()
        if not line_code:
            return jsonify({"ok": False, "error": "Line wajib dipilih."}), 400
        daily_plan = float(body.get("daily_plan") or 0)
        work_plan = float(body.get("work_plan") or 0)
        working_min = int(float(body.get("working_min") or 0))
        jam_ke = int(float(body.get("jam_ke") or 1))
        actual_pcs = float(body.get("actual_pcs") or 0)
        if min(daily_plan, work_plan, working_min, jam_ke, actual_pcs) < 0 or jam_ke < 1:
            return jsonify({"ok": False, "error": "Nilai input tidak boleh negatif."}), 400
        now = datetime.now(WIB).strftime("%Y-%m-%d %H:%M:%S")
        from app import _save_pulse_to_db
        schedule = {
            "tanggal": tanggal, "line_code": line_code, "shift": shift,
            "buyer_style": str(body.get("buyer_style") or ""),
            "buyer": str(body.get("buyer") or ""), "style": str(body.get("style") or ""),
            "daily_plan": daily_plan, "work_plan": work_plan,
            "working_min": working_min, "start_time": str(body.get("start_time") or "07:00"),
            "updated_at": now,
        }
        hourly = {"tanggal": tanggal, "line_code": line_code, "shift": shift,
                  "jam_ke": jam_ke, "work_plan": work_plan,
                  "actual_pcs": actual_pcs, "updated_at": now}
        if not _save_pulse_to_db(schedule, hourly):
            return jsonify({"ok": False, "error": "Gagal menyimpan monitoring ke database."}), 503
        return jsonify({"ok": True, "message": f"Data Line {line_code} berhasil disimpan."})
    except (TypeError, ValueError):
        return jsonify({"ok": False, "error": "Periksa kembali nilai angka pada input."}), 400


@mobile_api.post("/api/mobile/weekly-shipment")
def mobile_weekly_shipment_save():
    denied = _require_roles("admin")
    if denied:
        return denied
    body = request.get_json(silent=True) or {}
    weeks = body.get("w")
    limits = body.get("lim")
    if not isinstance(weeks, list) or len(weeks) != 5 or not isinstance(limits, list) or len(limits) != 3:
        return jsonify({"ok": False, "error": "Input harus berisi lima minggu dan tiga batas WIP."}), 400
    try:
        def number(value, label):
            result = float(str(value).replace(",", "."))
            if result < 0 or not __import__("math").isfinite(result):
                raise ValueError(f"{label} harus angka valid dan tidak negatif.")
            return result
        rows = []
        for index, week in enumerate(weeks, start=1):
            if not isinstance(week, dict):
                raise ValueError(f"Format W{index} tidak valid.")
            values = {}
            for stage in ("sew", "tra", "pol", "shp"):
                pair = week.get(stage)
                if not isinstance(pair, list) or len(pair) != 2:
                    raise ValueError(f"Plan dan Actual {stage.upper()} W{index} wajib diisi.")
                values[f"{stage}_plan"] = number(pair[0], f"{stage.upper()} Plan W{index}")
                values[f"{stage}_actual"] = number(pair[1], f"{stage.upper()} Actual W{index}")
            rows.append({"week_no": index, **values})
        wip = [number(v, f"Batas WIP {i+1}") for i, v in enumerate(limits)]
        upd = str(body.get("upd") or datetime.now(WIB).strftime("%d %b %Y %H:%M"))[:100]
        result = _supabase_rest("rpc/save_weekly_shipment", "POST", payload={"payload": {**body, "upd": upd}})
        if not isinstance(result, dict) or not result.get("ok"):
            raise RuntimeError("Database tidak mengonfirmasi penyimpanan.")
        saved = _supabase_rest("weekly_shipment_data", query="select=week_no,sew_plan,sew_actual,tra_plan,tra_actual,pol_plan,pol_actual,shp_plan,shp_actual&order=week_no.asc") or []
        settings = _supabase_rest("weekly_shipment_settings", query="select=lim_sew_tra,lim_tra_pol,lim_pol_shp,upd_label&id=eq.1&limit=1") or []
        if len(saved) != 5 or len(settings) != 1:
            raise RuntimeError("Verifikasi data tersimpan tidak lengkap.")
        for i, row in enumerate(saved):
            if int(row.get("week_no", 0)) != i + 1 or any(float(row.get(k, -1)) != float(v) for k, v in rows[i].items() if k != "week_no"):
                raise RuntimeError(f"Verifikasi W{i+1} gagal.")
        st = settings[0]
        if [int(st.get("lim_sew_tra", -1)), int(st.get("lim_tra_pol", -1)), int(st.get("lim_pol_shp", -1))] != [int(v) for v in wip] or st.get("upd_label") != upd:
            raise RuntimeError("Verifikasi batas WIP gagal.")
        return jsonify({"ok": True, "verified": True, "upd": upd})
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    except Exception:
        current_app.logger.exception("Mobile weekly shipment save failed")
        return jsonify({"ok": False, "error": "Gagal menyimpan Weekly Shipment."}), 500


@mobile_api.post("/api/mobile/skill-matrix")
def mobile_skill_matrix_manage():
    denied = _require_roles("admin")
    if denied:
        return denied
    body = request.get_json(silent=True) or {}
    action = str(body.get("action") or "add_operator")
    try:
        if action == "add_line":
            code = str(body.get("line_code") or "").strip().upper()
            if not code or len(code) > 20:
                raise ValueError("Kode line wajib diisi (maksimal 20 karakter).")
            _supabase_rest("d2_skill_matrix_lines", "POST", "on_conflict=line_code",
                           [{"line_code": code, "is_active": True}],
                           "resolution=merge-duplicates,return=minimal")
            return jsonify({"ok": True, "message": f"Line {code} berhasil ditambahkan."})
        if action == "toggle_line":
            code = str(body.get("line_code") or "").strip().upper()
            if not code:
                raise ValueError("Kode line tidak valid.")
            active = bool(body.get("is_active"))
            _supabase_rest("d2_skill_matrix_lines", "PATCH", "line_code=eq." + __import__("urllib.parse").parse.quote(code, safe=""),
                           {"is_active": active}, "return=minimal")
            return jsonify({"ok": True, "message": f"Status Line {code} diperbarui."})
        name = str(body.get("name") or "").strip()
        nik = str(body.get("nik") or "").strip()
        process = str(body.get("process") or "").strip()
        line_code = str(body.get("line_code") or "").strip().upper()
        smv = float(str(body.get("smv") or "").replace(",", "."))
        if not all((name, nik, process, line_code)) or smv <= 0 or not __import__("math").isfinite(smv):
            raise ValueError("Nama, NIK, proses, line, dan SMV valid wajib diisi.")
        active = _supabase_rest("d2_skill_matrix_lines", query="select=line_code&line_code=eq." + __import__("urllib.parse").parse.quote(line_code, safe="") + "&is_active=eq.true&limit=1") or []
        if not active:
            raise ValueError("Line tidak ditemukan atau sedang nonaktif.")
        profile = g.mobile_profile
        _supabase_rest("d2_skill_matrix_operators", "POST", payload=[{
            "name": name, "nik": nik, "process": process, "smv": round(smv, 3),
            "line_code": line_code, "created_by": profile.get("id"),
            "updated_at": datetime.now(WIB).isoformat(),
        }], prefer="return=minimal")
        grade = "A" if smv > 1 else ("B" if smv >= 0.6 else "C")
        return jsonify({"ok": True, "message": f"Operator berhasil disimpan. Grade {grade}."})
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    except Exception:
        current_app.logger.exception("Mobile Skill Matrix update failed")
        return jsonify({"ok": False, "error": "Gagal menyimpan Skill Matrix."}), 500

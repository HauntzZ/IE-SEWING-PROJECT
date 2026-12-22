from datetime import datetime
import math
from urllib.parse import quote

from flask import Blueprint, jsonify, request, session


def register_mobile_api(app):
    import app as core

    bp = Blueprint("mobile_api", __name__, url_prefix="/api/mobile")

    @bp.before_request
    def authenticate_mobile_request():
        authorization = request.headers.get("Authorization", "")
        if not authorization.startswith("Bearer "):
            return jsonify({"ok": False, "error": "Authentication required."}), 401

        token = authorization[7:].strip()
        if not token:
            return jsonify({"ok": False, "error": "Invalid access token."}), 401

        supabase_url = core.os.environ.get("SUPABASE_URL", "").rstrip("/")
        publishable_key = core.os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")
        if not supabase_url or not publishable_key:
            return jsonify({"ok": False, "error": "Authentication service is not configured."}), 503

        try:
            auth_user = core._supabase_json_request(
                supabase_url + "/auth/v1/user",
                {"apikey": publishable_key, "Authorization": "Bearer " + token},
            )
            user_id = auth_user.get("id")
            if not user_id:
                return jsonify({"ok": False, "error": "Session is invalid. Please sign in again."}), 401
            profile = core._get_supabase_profile_by_auth_user(user_id, token)
            if not profile:
                return jsonify({"ok": False, "error": "IE Sewing profile was not found."}), 403
        except Exception:
            return jsonify({"ok": False, "error": "Unable to verify the current session."}), 401

        # Populate the same request-scoped identity used by the existing web
        # authorization helpers. The app sends its current Supabase JWT per call.
        session["user_id"] = profile["id"]
        session["username"] = profile.get("username") or ""
        session["user_email"] = profile.get("email") or auth_user.get("email") or ""
        session["user_role"] = profile.get("role") or "viewer"
        session["supabase_access_token"] = token
        session.pop("supabase_public_read_fallback", None)
        return None

    def allowed(*roles):
        return session.get("user_role") in roles

    def number(value, label):
        if value is None or str(value).strip() == "":
            raise ValueError(label + " is required.")
        try:
            parsed = float(str(value).replace(",", "."))
        except (TypeError, ValueError):
            raise ValueError(label + " must be a valid number.") from None
        if not math.isfinite(parsed) or parsed < 0:
            raise ValueError(label + " must be zero or greater.")
        return parsed

    @bp.get("/me")
    def me():
        return jsonify({
            "ok": True,
            "profile": {
                "id": session.get("user_id"),
                "username": session.get("username"),
                "role": session.get("user_role"),
                "email": session.get("user_email"),
            },
        })

    @bp.get("/dashboard")
    @bp.get("/weekly-performance")
    def dashboard_data():
        try:
            data = core.load_excel_dashboard()
            data = core.apply_daily_output_inputs(data)
            data["kpi"]["actual_mtd"] = 74489
            data["kpi"]["plan_mtd"] = 77035
            data["kpi"]["ach_mtd"] = 0.967
            data["kpi"]["prod_mtd"] = 9.41
            data["kpi"]["net_var_mtd"] = -2546
            return jsonify({"ok": True, **data})
        except Exception:
            core.app.logger.exception("Mobile dashboard data load failed")
            return jsonify({"ok": False, "error": "Dashboard data is temporarily unavailable."}), 503

    @bp.get("/live-pulse")
    def live_pulse_get():
        try:
            date_value = core._normalize_date(request.args.get("date"))
            data = core.build_live_pulse_payload(date_value)
            return jsonify({"ok": True, **data})
        except Exception:
            core.app.logger.exception("Mobile live pulse load failed")
            return jsonify({"ok": False, "error": "Live production data is unavailable."}), 503

    @bp.post("/live-pulse")
    def live_pulse_save():
        if not allowed("admin"):
            return jsonify({"ok": False, "error": "Admin access is required."}), 403
        data = request.get_json(silent=True) or {}
        try:
            date_value = core._normalize_date(data.get("tanggal"))
            line = str(data.get("line_code") or "").strip().upper()
            shift = str(data.get("shift") or "MORNING").strip().upper()
            if not line:
                raise ValueError("Line is required.")
            if shift not in ("MORNING", "NIGHT"):
                raise ValueError("Shift is invalid.")
            plan = number(data.get("daily_plan"), "Daily plan")
            work_plan = number(data.get("work_plan", 0), "Hourly plan")
            actual = number(data.get("actual_pcs"), "Actual output")
            jam = int(number(data.get("jam_ke"), "Hour number"))
            if jam < 1 or jam > 24:
                raise ValueError("Hour number must be between 1 and 24.")
            now = datetime.now(core.WIB).strftime("%Y-%m-%d %H:%M:%S")
            buyer = str(data.get("buyer") or "").strip()
            style = str(data.get("style") or "").strip()
            schedule = {
                "tanggal": date_value, "line_code": line, "shift": shift,
                "buyer": buyer, "style": style, "buyer_style": " / ".join(x for x in (buyer, style) if x),
                "daily_plan": plan, "work_plan": work_plan,
                "working_min": int(number(data.get("working_min", 0), "Working minutes")),
                "start_time": str(data.get("start_time") or "07:00"), "updated_at": now,
            }
            hourly = {"jam_ke": jam, "work_plan": work_plan, "actual_pcs": actual}
            if not core._save_pulse_to_db(schedule, hourly):
                raise RuntimeError("Supabase did not confirm the save.")
            verified = core.get_pulse_data(date_value)
            key = core._norm_key(line, shift)
            if key not in verified.get("schedules", {}):
                raise RuntimeError("Save verification failed for the line schedule.")
            latest = [x for x in verified.get("hourly", []) if x.get("line_code") == line and x.get("shift") == shift and int(x.get("jam_ke", 0)) == jam]
            if not latest or float(latest[-1].get("actual_pcs", -1)) != actual:
                raise RuntimeError("Save verification failed for hourly output.")
            return jsonify({"ok": True, "verified": True, "updated_at": now})
        except ValueError as exc:
            return jsonify({"ok": False, "error": str(exc)}), 400
        except Exception:
            core.app.logger.exception("Mobile live pulse save failed")
            return jsonify({"ok": False, "error": "Production data could not be saved. Please retry."}), 500

    @bp.post("/daily-output")
    def daily_output_save():
        if not allowed("admin", "ie_input"):
            return jsonify({"ok": False, "error": "IE input access is required."}), 403
        body = request.get_json(silent=True) or {}
        rows = body.get("rows") if isinstance(body.get("rows"), list) else [body]
        if not rows:
            return jsonify({"ok": False, "error": "At least one line is required."}), 400
        try:
            line_master = core._supabase_rest(
                "d2_skill_matrix_lines",
                query="select=line_code&is_active=eq.true",
            ) or []
            active_lines = {str(x.get("line_code") or "").strip().upper() for x in line_master}
            stamp = datetime.now(core.WIB).isoformat()
            payload = []
            for row in rows:
                date_value = datetime.strptime(str(row.get("production_date") or ""), "%Y-%m-%d").date().isoformat()
                line = str(row.get("line_code") or "").strip().upper()
                if line not in active_lines:
                    raise ValueError("Line " + (line or "—") + " is not active.")
                payload.append({
                    "production_date": date_value,
                    "line_code": line,
                    "plan_pcs": number(row.get("plan_pcs"), "Plan " + line),
                    "actual_pcs": number(row.get("actual_pcs"), "Actual " + line),
                    "created_by": session.get("user_id"),
                    "updated_at": stamp,
                })
            core._supabase_rest(
                "daily_output_excel_imports", "POST",
                "on_conflict=production_date,line_code", payload,
                "resolution=merge-duplicates,return=minimal",
            )
            for row in payload:
                check = core._supabase_rest(
                    "daily_output_excel_imports",
                    query="select=production_date,line_code,plan_pcs,actual_pcs&production_date=eq."
                    + row["production_date"] + "&line_code=eq." + quote(row["line_code"], safe="") + "&limit=1",
                ) or []
                if not check or float(check[0].get("plan_pcs", -1)) != row["plan_pcs"] or float(check[0].get("actual_pcs", -1)) != row["actual_pcs"]:
                    raise RuntimeError("Read-after-write verification failed for Line " + row["line_code"])
            return jsonify({"ok": True, "verified": True, "saved": len(payload), "updated_at": stamp})
        except ValueError as exc:
            return jsonify({"ok": False, "error": str(exc)}), 400
        except Exception:
            core.app.logger.exception("Mobile daily output save failed")
            return jsonify({"ok": False, "error": "Daily output could not be saved. Check the connection and retry."}), 500

    @bp.get("/skill-matrix")
    def skill_matrix_get():
        try:
            lines = core._supabase_rest("d2_skill_matrix_lines", query="select=line_code,is_active&order=line_code.asc") or []
            operators = core._supabase_rest("d2_skill_matrix_public", query="select=id,name,process,smv,line_code,grade") or []
            return jsonify({"ok": True, "lines": lines, "operators": operators})
        except Exception:
            core.app.logger.exception("Mobile Skill Matrix load failed")
            return jsonify({"ok": False, "error": "Skill Matrix data is unavailable."}), 503

    @bp.post("/skill-matrix")
    def skill_matrix_save():
        if not allowed("admin"):
            return jsonify({"ok": False, "error": "Admin access is required."}), 403
        data = request.get_json(silent=True) or {}
        action = str(data.get("action") or "add_operator")
        try:
            if action == "add_line":
                line = str(data.get("line_code") or "").strip().upper()
                if not line or len(line) > 20:
                    raise ValueError("Line code is required (max 20 characters).")
                core._supabase_rest("d2_skill_matrix_lines", "POST", "on_conflict=line_code",
                    [{"line_code": line, "is_active": True}], "resolution=merge-duplicates,return=minimal")
                return jsonify({"ok": True, "message": "Line " + line + " saved."})
            if action == "toggle_line":
                line = str(data.get("line_code") or "").strip().upper()
                if not line:
                    raise ValueError("Line code is required.")
                active = bool(data.get("is_active"))
                core._supabase_rest("d2_skill_matrix_lines", "PATCH",
                    "line_code=eq." + quote(line, safe=""), {"is_active": active}, "return=minimal")
                return jsonify({"ok": True, "message": "Line status updated."})

            name = str(data.get("name") or "").strip()
            nik = str(data.get("nik") or "").strip()
            process = str(data.get("process") or "").strip()
            line = str(data.get("line_code") or "").strip().upper()
            smv = number(data.get("smv"), "SMV")
            if not name or not nik or not process or not line or smv <= 0:
                raise ValueError("Name, NIK, process, line and SMV are required.")
            active = core._supabase_rest("d2_skill_matrix_lines", query="select=line_code&line_code=eq." + quote(line, safe="") + "&is_active=eq.true&limit=1") or []
            if not active:
                raise ValueError("Line is not active.")
            core._supabase_rest("d2_skill_matrix_operators", "POST", payload=[{
                "name": name, "nik": nik, "process": process, "smv": round(smv, 3),
                "line_code": line, "created_by": session.get("user_id"), "updated_at": datetime.now(core.WIB).isoformat()
            }], prefer="return=minimal")
            return jsonify({"ok": True, "message": "Operator saved."})
        except ValueError as exc:
            return jsonify({"ok": False, "error": str(exc)}), 400
        except Exception:
            core.app.logger.exception("Mobile Skill Matrix save failed")
            return jsonify({"ok": False, "error": "Skill Matrix update failed. Check permissions and duplicate NIK."}), 500

    @bp.get("/weekly-shipment")
    def weekly_shipment_get():
        return core.api_weekly_shipment_get()

    @bp.post("/weekly-shipment")
    def weekly_shipment_save():
        if not allowed("admin"):
            return jsonify({"ok": False, "error": "Admin access is required."}), 403
        return core.api_weekly_shipment_save()

    app.register_blueprint(bp)

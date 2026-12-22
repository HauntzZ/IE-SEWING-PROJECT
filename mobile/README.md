# IE Sewing Mobile (Android)

Native Android companion app for the IE Sewing web system at https://ie-d2.vercel.app.

## Product direction
- Native React Native / Expo UI; not a WebView wrapper.
- Full menu surface: Dashboard, Daily Input, Live Production, Skill Matrix, Weekly Shipment, Weekly Performance, and account/settings.
- Supabase Auth uses the existing username convention: \`<username>@dress2-login.invalid\`.
- Existing Supabase project and role model remain authoritative. No new database or production schema is created by this mobile client.
- Admin-only actions remain hidden and must also be enforced by server/database authorization.

## UX principles
- Mobile-first, one-thumb navigation, bottom tabs for frequent tasks.
- Large touch targets, readable data density, numeric-friendly forms, sticky save actions.
- Explicit loading, empty, offline, success, and error states.
- Consistent design tokens and accessible contrast.
- No silent optimistic success: writes show success only after backend confirmation.

## Build
Install dependencies, configure only the public Supabase URL and publishable key in local Expo environment, then:
\`\`\`bash
npx expo start
eas build --platform android --profile preview
\`\`\`
The preview profile is configured for an installable APK. Never put a Supabase secret/service-role key in the app.

## Integration status
The branch includes native login, dashboard, daily-output input, live monitoring, Skill Matrix directory, Weekly Performance, Weekly Shipment read view, and role-aware Admin Live Pulse view. The authenticated Flask mobile API validates the current Supabase JWT and profile role; daily-output and admin writes are guarded and verified after save. The remaining work is completing native edit flows for Admin Live Pulse, Skill Matrix administration, Weekly Shipment, Excel workbook import, and end-to-end Android testing. The mobile branch is isolated from production until reviewed and deployed.

## Current validation
The Python mobile API module is checked with `py_compile`; the Android app uses a CI workflow for Expo dependency compatibility and TypeScript checks. Production deployment and APK signing are intentionally separate from this isolated feature branch.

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
This branch is the native mobile foundation and UI shell. API parity is a separate implementation phase: existing web routes are predominantly Flask session/form routes, so the app must not bypass role checks or write directly to production tables until authenticated mobile endpoints and RLS are verified.

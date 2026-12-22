# IE Sewing Android App

Native Android client using Kotlin and Jetpack Compose.

## Scope
- Existing IE Sewing username/password login.
- Native entry points for Dashboard, Monitoring, Daily Input, Weekly Shipment, Weekly Performance, and Skill Matrix.
- Uses the existing Vercel API and Supabase database. No second production database.
- Mobile endpoints are namespaced under `/api/mobile/*`; existing browser routes are kept separate.

## Build
Open `android/` in Android Studio with JDK 17 and Android SDK 35. Run **Build > Build APK(s)**. The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Development status
Initial native foundation. Login and read-only data contracts are the first milestone. Native edit forms, Excel document picker/upload, admin actions, offline queueing, push notifications, and device QA are subsequent milestones.

## Security
- No Supabase service-role key is included in the Android app.
- User-scoped Supabase Auth tokens are used for mobile API requests.
- Access tokens are stored using AndroidX encrypted preferences.

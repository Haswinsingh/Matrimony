# Android API Migration Status

The repository currently has no Android application directory, Capacitor configuration, Gradle wrapper, or native build files. The existing website is Vite/React and Firebase Hosting is configured. An Android build or direct Firestore call-site inventory cannot be run without the Android source project; no replacement Android app has been created.

When the existing Android project is available:

- Keep Firebase Authentication, Firebase Storage, and Firebase Cloud Messaging.
- Send Firebase ID tokens as `Authorization: Bearer <token>` on backend REST requests.
- Use the environment-specific HTTPS backend URL; never use localhost in release builds.
- Replace Firestore data reads/writes with REST APIs and authenticated Socket.IO WebSockets for message delivery.
- Preserve existing screens, payment verification behavior, storage paths, and FCM token registration.
- Run login, profile, search, contact, messaging, event, payment, and FCM tests before release.

Android migration status: **BLOCKED** pending restoration of the Android source project and Android SDK/Gradle build environment.

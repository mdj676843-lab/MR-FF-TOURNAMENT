MR FF TOURNAMENT — ONLINE BACKEND STARTER

This package adds a real server-side database and protected admin endpoints to the responsive website.

FEATURES
- Public tournament list and player registration
- SQLite database stored on the server
- Admin login with bcrypt password hashing
- HTTP-only, SameSite strict session cookies
- Login rate limiting, Helmet security headers
- Admin-only tournament publishing and registration viewing
- No payments or cash-entry features

RUN LOCALLY
1. Install Node.js 20 or newer.
2. Extract this ZIP and open a terminal in the extracted folder.
3. Copy .env.example to .env and set:
   - SESSION_SECRET: long random secret (32+ characters)
   - ADMIN_USERNAME: your chosen admin username
   - ADMIN_PASSWORD: unique password (12+ characters)
4. Run: npm install
5. Run: npm start
6. Open http://localhost:3000

DEPLOY ONLINE
Deploy this Node.js project to a hosting provider that supports persistent disk storage.
Set the environment variables in the host dashboard; do not upload your .env file.
Set DATA_DIR to a persistent disk path. Use HTTPS.
Do not use ephemeral storage for SQLite or sessions.
Back up the data directory regularly.

IMPORTANT
- This is a starter implementation, not a security-audited production service.
- The first admin is created from environment variables on first startup.
  If you change ADMIN_PASSWORD later, the existing account hash is not automatically changed.
- No public admin signup exists.
- Admin can view player UIDs; restrict access to trusted organizers and publish a privacy policy.
- Add CSRF protection, email/phone verification, data retention/deletion, audit logs,
  backups, monitoring, and load testing before a public launch.
- Registration records are personal data; collect only what is needed and obtain appropriate consent.
- No payment processing, paid entry, cash prizes, or gambling features are included.
- This package is a website/PWA; it does not create a signed Android APK.

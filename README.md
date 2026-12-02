# Ghorbari Backend

Production-ready REST API for the **Ghorbari** Flutter real estate app, built with **Node.js 22, TypeScript, Express, MongoDB (Mongoose), and MVC + Service architecture**.

- **No role-based gating:** every registered user can browse, search, favorite, and publish/manage their own property listings.
- **Free-tier friendly:** runs on **MongoDB Atlas M0 (free forever)**, optional **Cloudinary free tier (25 GB)** for property photos (falls back to safe local `/uploads`), and optional **Google Sign-In**.

---

## Architecture (MVC + Service Layer)

```text
src/
├── config/          # Zod-validated env config & Mongoose DB connection
├── models/          # Mongoose schemas (User, Property, Favorite, Notification, RefreshToken, VerificationCode)
├── validators/      # Zod request body & query validation schemas
├── middlewares/     # Auth (JWT + optionalAuth), validation, rate limiting, Multer upload, error handler
├── services/        # Business logic (auth, token, otp, email, sms, property, user, upload, notification)
├── controllers/     # Thin HTTP handlers (request -> service -> JSON view)
├── routes/          # Modular Express routers mounted at /api/v1
├── docs/            # OpenAPI 3.0 specification (/api-docs)
├── scripts/         # Database seed script (npm run seed)
├── utils/           # ApiError, asyncHandler, response view, crypto, password, phone, logger
├── app.ts           # Express app configuration
└── server.ts        # Server startup & graceful shutdown
```

---

## Quick Start

```bash
npm install
cp .env.example .env
# Start local MongoDB + Mailpit inbox (or set MONGODB_URI to your MongoDB Atlas URI)
docker compose up -d
# Optional: seed 3 sample Dhaka properties + demo user (demo@ghorbari.app / DemoPass123)
npm run seed
# Start development server
npm run dev
```

- API base URL: `http://localhost:4000/api/v1`
- Health check: `http://localhost:4000/api/v1/health`
- Swagger UI: `http://localhost:4000/api-docs` (disabled in production)

### Connecting the Flutter App

In `ghorbari/lib/core/api/api_endpoints.dart`, point `baseUrl` to your backend:

```dart
static const String baseUrl = 'http://<YOUR_HOST>:4000/api/v1';
```

---

## API Endpoints (`/api/v1`)

| Module | Method & Path | Auth | Description |
|---|---|---|---|
| **System** | `GET /health` | Public | API & MongoDB health check |
| **Auth** | `POST /auth/register` | Public | Register user & send email verification OTP |
| **Auth** | `POST /auth/verify-email` | Public | Verify email OTP & issue access + refresh tokens |
| **Auth** | `POST /auth/resend-verification` | Public | Resend email OTP (with cooldown) |
| **Auth** | `POST /auth/login` | Public | Login via email or phone + password |
| **Auth** | `POST /auth/google` | Public | Sign in with Google ID token |
| **Auth** | `POST /auth/refresh` | Public | Rotate refresh token pair (with reuse detection) |
| **Auth** | `POST /auth/logout` | Public | Revoke refresh token |
| **Auth** | `POST /auth/forgot-password` | Public | Send password reset OTP |
| **Auth** | `POST /auth/reset-password` | Public | Reset password & revoke all active sessions |
| **Auth** | `POST /auth/phone/send-otp` | Bearer | Send phone verification OTP |
| **Auth** | `POST /auth/phone/verify` | Bearer | Verify phone OTP |
| **Users** | `GET /users/me` | Bearer | Get current user profile |
| **Users** | `PATCH /users/me` | Bearer | Update profile (name, phone, language, photo) |
| **Users** | `PATCH /users/me/password` | Bearer | Change password |
| **Users** | `GET /users/me/properties` | Bearer | List logged-in user's published properties |
| **Users** | `GET /users/me/favorites` | Bearer | List logged-in user's favorite properties |
| **Properties** | `GET /properties` | Optional | Search, filter (`purpose`, `type`, `minPrice`, `maxPrice`, `minBeds`, `features`, `sortBy`), paginate |
| **Properties** | `GET /properties/featured` | Optional | Featured properties for Home screen |
| **Properties** | `GET /properties/:id` | Optional | Single property detail |
| **Properties** | `POST /properties` | Bearer | Publish listing (`multipart/form-data` with up to 8 images or JSON) |
| **Properties** | `PATCH /properties/:id` | Bearer | Edit own listing |
| **Properties** | `DELETE /properties/:id` | Bearer | Delete own listing |
| **Properties** | `POST /properties/:id/favorite` | Bearer | Toggle favorite |
| **Notifications** | `GET /notifications` | Bearer | List notifications + `unreadCount` |
| **Notifications** | `PATCH /notifications/:id/read` | Bearer | Mark one notification read |
| **Notifications** | `PATCH /notifications/read-all` | Bearer | Mark all notifications read |

---

## Quality, Security & CI/CD

Every push and pull request runs GitHub Actions (`.github/workflows/ci.yml` & `.github/workflows/codeql.yml`):

1. `npm run typecheck` — Strict TypeScript check
2. `npm run lint` — ESLint static checks
3. `npm run build` — Production compilation to `dist/`
4. `npm test` — Jest + Supertest integration tests with in-memory MongoDB
5. `npm audit --omit=dev --audit-level=high` — Production dependency vulnerability gate
6. **Gitleaks** — Prevents committing leaked secrets/keys
7. **CodeQL** — Automated SAST security analysis
8. **Docker Build** — Verifies production container builds cleanly on `main`

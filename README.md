# Ghorbari Backend

REST API for the Ghorbari real estate app (buy, rent, sell with verified people, properties and documents).

**Built now:** the full authentication system (register, email verification, login, refresh, logout, forgot/reset password, phone verification).
**Planned next:** properties, documents + AI report, admin review (see Roadmap).

---

## 1. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Runtime | Node.js 20+ | Required by you; large ecosystem |
| Web framework | Express 4 | Simple, standard, easy to learn |
| Database | PostgreSQL 16 | Relational data (users, listings, documents); PostGIS later for maps |
| ORM | Sequelize 6 | Models = the "M" in MVC |
| Validation | Zod | Cleans and checks every request |
| Passwords | bcrypt (bcryptjs), cost 12 | Slow on purpose, so stolen hashes are hard to crack |
| Tokens | JWT access token (15 min) + rotating refresh token (30 days) | Standard for mobile apps |
| Email | Nodemailer + any SMTP (Mailpit for local) | Sends verification and reset codes |
| Security | Helmet, CORS, rate limiting | Basic protection from the first day |
| API docs | Swagger UI at `/api-docs` | Test every API in the browser |
| Tests | Jest + Supertest | 18 automated tests |
| Local infra | Docker Compose (Postgres + Mailpit) | One command to start the database and a fake inbox |

Later: Redis + BullMQ (background AI jobs), Cloudinary or S3 (file storage), Gemini API (document AI), Render/Railway + Neon/Supabase (hosting).

## 2. System architecture

```mermaid
flowchart LR
  A[Flutter mobile app] -->|HTTPS + JWT| API
  W[Admin web dashboard] -->|HTTPS + JWT| API
  subgraph API[Node.js Express API]
    R[Routes] --> MW[Middlewares: rate limit, validate, authenticate]
    MW --> C[Controllers]
    C --> S[Services: business logic]
    S --> M[Models: Sequelize]
  end
  M --> DB[(PostgreSQL)]
  S --> E[Email SMTP]
  S --> SMS[SMS gateway]
  S -.later.-> Q[Redis + BullMQ queue]
  Q -.later.-> AI[AI worker: OCR + Gemini]
  S -.later.-> F[File storage: Cloudinary / S3]
```

### MVC in this project

| MVC part | Folder | Job |
|---|---|---|
| **Model** | `src/models` | Table definitions, relations, what a user is |
| **View** | `src/utils/response.js` | An API has no HTML pages, so the "view" is the JSON shape: `{ success, message, data }` |
| **Controller** | `src/controllers` | Reads the request, calls a service, sends the response. No business rules |
| Service (extra layer) | `src/services` | All business rules (hash password, send code, lock account). Keeps controllers small and logic testable |
| Routes | `src/routes` | Maps URL + method to middlewares + controller |
| Middlewares | `src/middlewares` | Validation, authentication, rate limits, error handling |
| Validators | `src/validators` | Zod schemas: what a valid request looks like |

**A request travels:** Route -> rate limiter -> validate -> (authenticate) -> Controller -> Service -> Model -> Database, then back as JSON.

### Folder structure

```
ghorbari-backend/
  src/
    config/        env.js (checks .env), database.js
    models/        User, VerificationCode, RefreshToken, index (relations)
    controllers/   auth.controller.js
    services/      auth, token, otp, email, sms
    routes/        index.js (mounts modules), auth.routes.js
    middlewares/   validate, authenticate, rateLimiter, errorHandler
    validators/    auth.validator.js
    utils/         ApiError, asyncHandler, response, crypto, password, phone
    docs/          openapi.js (Swagger page content)
    app.js         Express setup (no listening)
    server.js      Starts DB + server, graceful shutdown
  tests/           auth.test.js, docs.test.js (18 tests)
  scripts/         sync-db.js
  docker-compose.yml, .env.example, api.http
```

## 3. Getting started

Requirements: Node.js 20+, Docker Desktop (or your own PostgreSQL).

```bash
npm install
cp .env.example .env          # Windows: copy .env.example .env
```
Open `.env` and replace the two secrets with random values:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Start the database and the fake inbox, then the API:
```bash
docker compose up -d          # Postgres on 5432, Mailpit inbox on http://localhost:8025
npm run dev                   # API on http://localhost:4000/api/v1
```
With `DB_AUTO_SYNC=true` the tables are created on start. Check: http://localhost:4000/api/v1/health

Without Docker: install PostgreSQL yourself, create a database, set `DATABASE_URL`, and leave `SMTP_HOST` empty. Emails (with the codes) will then print in the terminal.

Run tests (no database needed, they use an in-memory one): `npm test`

**API documentation (Swagger):** with the server running, open http://localhost:4000/api-docs. Every API has a "Try it out" button. To test login-only APIs, copy the `accessToken` from login/verify-email, click **Authorize**, and paste it. The page is hidden when `NODE_ENV=production`. When you add a new API, also add it to `src/docs/openapi.js`.

## 4. Authentication API

Base URL: `/api/v1/auth`. Success: `{ "success": true, "message": "...", "data": {...} }`. Error: `{ "success": false, "message": "...", "code": "...", "errors": [{field, message}] }`.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/register` | no | Create account, send email code |
| POST | `/verify-email` | no | Confirm email, returns user + tokens |
| POST | `/resend-verification` | no | Send a new code |
| POST | `/login` | no | Email or phone + password, returns user + tokens |
| POST | `/refresh` | no | Swap refresh token for new access + refresh tokens |
| POST | `/logout` | no | Revoke the refresh token |
| POST | `/forgot-password` | no | Send reset code (same reply whether email exists or not) |
| POST | `/reset-password` | no | Code + new password; logs out all devices |
| GET | `/me` | Bearer | Current user |
| POST | `/phone/send-otp` | Bearer | SMS code to the user's phone |
| POST | `/phone/verify` | Bearer | Confirm phone code |

### Examples

```json
POST /register
{ "fullName": "Karim Hossain", "email": "karim@example.com", "phone": "01912345678", "password": "Secret123", "role": "owner" }
```
`role` is `buyer` (default, also renters), `owner` or `agent`. `admin` cannot self-register. Phone accepts `01XXXXXXXXX`, `8801XXXXXXXXX` or `+8801XXXXXXXXX` and is stored as `+8801XXXXXXXXX`.

```json
POST /verify-email    { "email": "karim@example.com", "code": "067249" }
POST /login           { "identifier": "karim@example.com", "password": "Secret123" }   // or the phone number
POST /refresh         { "refreshToken": "..." }
POST /forgot-password { "email": "karim@example.com" }
POST /reset-password  { "email": "karim@example.com", "code": "224393", "newPassword": "Brandnew789" }
GET  /me              Authorization: Bearer <accessToken>
```

Useful error `code` values for the app: `EMAIL_NOT_VERIFIED` (send the user to the code screen), `INVALID_CREDENTIALS`, `ACCOUNT_LOCKED`, `INVALID_CODE`, `OTP_ATTEMPTS_EXCEEDED`, `TOKEN_EXPIRED` (call `/refresh`), `REFRESH_TOKEN_REUSED` (force login), `VALIDATION_ERROR`.

### Flows

**Register:** `/register` -> user gets email code -> `/verify-email` -> logged in (tokens returned).
**Login:** `/login` -> if `EMAIL_NOT_VERIFIED` -> `/resend-verification` -> `/verify-email`.
**Forgot password:** `/forgot-password` -> email code -> `/reset-password` -> `/login`.
**Staying logged in (Flutter):** keep both tokens in `flutter_secure_storage`. Send the access token on every call. On `TOKEN_EXPIRED`, call `/refresh`, save the NEW pair, retry once. Refresh tokens rotate, so always replace the saved one.

## 5. Security built in

- Passwords: bcrypt cost 12, 8-72 characters with a letter and a number. Never returned by the API.
- Verification and reset codes: 6 digits from a secure random source, stored only as an HMAC hash, expire in 10 minutes, one-time use, max 5 wrong tries, only the newest code works, resend cooldown.
- Login: same error for wrong email and wrong password, fake hash check so timing does not reveal accounts, lock for 15 minutes after 5 wrong passwords.
- Forgot password and resend never reveal whether an email is registered.
- Refresh tokens: stored as SHA-256 hashes, rotate on every use, reuse of an old one revokes all sessions of that user.
- Reset password revokes every session; older access tokens are rejected after a password change.
- Admin role cannot be chosen at registration.
- Helmet headers, CORS allow-list, body size limit (10 kb), rate limits on all auth routes (stricter where email/SMS is sent).
- `.env` is validated at startup; the app refuses to start with weak or missing secrets.

## 6. Before going to production

1. Replace `DB_AUTO_SYNC` with real migrations (`sequelize-cli` or `umzug`).
2. Use a real SMTP provider (Brevo, Mailgun, SendGrid, Gmail app password) and a Bangladeshi SMS gateway in `src/services/sms.service.js`.
3. Set `NODE_ENV=production`, `DB_SSL=true` if your host needs it, strong secrets, and the real `CORS_ORIGINS`.
4. Move rate limiting to Redis when you run more than one server.
5. Add a logging/monitoring tool (Sentry, Better Stack).
6. Decide your privacy policy for phone, email and any future ID photos.

## 7. Roadmap (next modules, same pattern)

Each module = model + validator + service + controller + route file, plus one line in `routes/index.js`.

| Order | Module | Main tables | Notes |
|---|---|---|---|
| 1 | Profile and trust levels | `user_verifications` | ID photo + selfie review by admin (optional) |
| 2 | Properties | `properties`, `property_images` | sale/rent, price, size, lat/lng, status (draft, pending, verified, rejected) |
| 3 | File upload | `documents` | Multer + Cloudinary/S3, images and PDF, max 10 MB |
| 4 | AI document report | `ai_reports` | Queue job: OCR -> Gemini -> checklist, confidence, risk flags |
| 5 | Admin review | `review_actions` | Approve/reject with reason, audit log |
| 6 | Search and price check | `price_records` | Filters, map bounds, fair price range per area |
| 7 | Inquiries, favorites, compare | `inquiries`, `favorites` | Notifications |
| 8 | Ask AI (RAG) | `law_chunks` | Answers must show a source |

Note: your proposal named FastAPI for the backend. This project uses Node.js instead. The AI part can run inside Node (Gemini API) or as a small separate Python service that Node calls later.
# Ghorbari-Backend

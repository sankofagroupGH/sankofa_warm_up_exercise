# Daymark Backend Integration Report

**Inspection basis:** backend source, Alembic migration, API tests, requirements, deployment configuration, README, `FRONTEND_PRD.md`, and `UI_UX_SPEC.md`. This report describes the checked-in implementation; statements labeled **Inferred** are deductions from that code. No backend files were changed.

## 1. Executive summary

The backend is a Python **FastAPI** JSON API using SQLAlchemy 2 and Alembic, not Flask. The app entry point is `app.main:app`. It stores users, task lists, tasks, and server-side sessions in SQLite by default; its configuration also supports PostgreSQL through psycopg 3.

Authentication is a random opaque session token in an HttpOnly cookie, with the session stored server-side. It is not JWT authentication. Registration and login return a CSRF token in JSON; every authenticated state-changing request (POST/PATCH/DELETE) must echo it in `X-CSRF-Token`. Protected reads need the session cookie but not the CSRF header.

All list and task operations required by the PRD are implemented, including task rename, complete, and reopen through one PATCH route. The PRD's proposed list/task endpoints are substantially supported. One additional `GET /api/lists/{list_id}` endpoint exists. There is no password reset, email verification, pagination, search, or list/task filtering. Tests verify login/session/CSRF behavior, CRUD flows, cascade deletion, and user isolation; tests were inspected but not run for this report.

The repository has no `frontend/` source directory in the inspected checkout, although the README describes one. The backend can serve a built React app from `frontend_dist` if that directory exists. A separately hosted frontend should use a same-site deployment or configure CORS and cookies carefully.

## 2. Backend technology stack

| Area | Verified implementation |
|---|---|
| Framework | FastAPI (`fastapi>=0.115`); Uvicorn ASGI server (`uvicorn[standard]>=0.32`) |
| Python runtime | Render config sets Python 3.12.7; README states Python 3.11+ locally |
| Validation/serialization | Pydantic v2 models; `pydantic-settings`; `EmailStr` uses email-validator |
| ORM/database | SQLAlchemy `>=2.0,<2.1`; SQLite fallback; PostgreSQL via `psycopg[binary]` 3 |
| Schema migration | Alembic; one initial migration, revision `0001` |
| Password hashing | `argon2-cffi`; Argon2id `PasswordHasher` |
| Tests | pytest, FastAPI TestClient backed by HTTPX |
| Deployment | Render web service; startup command runs Alembic then Uvicorn |

The dependency file uses minimum version ranges rather than exact versions, so a precise installed patch version cannot be determined from source alone.

## 3. Backend project structure and entry point

- `app/main.py`: constructs the FastAPI app, configures CORS and security headers, registers routers, defines health endpoint, and optionally serves a built SPA.
- `app/config.py`: environment-backed settings and PostgreSQL URL normalization.
- `app/database.py`: SQLAlchemy engine/session setup and `get_db` dependency; enables SQLite foreign keys.
- `app/models.py`: SQLAlchemy tables and relationships.
- `app/schemas.py`: Pydantic input/output contracts and validation.
- `app/security.py`: password hashing, opaque sessions, cookie issue/clear, session lookup.
- `app/deps.py`: authentication, CSRF, current-user, and list ownership dependencies.
- `app/routers/auth.py`: `/api/auth` routes.
- `app/routers/lists.py`: list and nested task collection routes.
- `app/routers/tasks.py`: individual task update/delete routes.
- `alembic/`: migration setup and initial schema migration.
- `scripts/seed_demo.py`: creates/replaces a demo user and sample data; this script deletes an existing account with the same configured email before reseeding.
- `tests/`: API and fixture tests.
- `requirements.txt`, `.env.example`, `render.yaml`, `README.md`: dependencies, environment template, Render setup, and project documentation.

The Render process entry point is `uvicorn app.main:app`; local development uses the same import target. `/docs` and `/openapi.json` are enabled outside production and disabled in production. `/api/health` is always registered.

## 4. Database models and relationships

| Model/table | Primary key and fields | Relationships and deletion behavior |
|---|---|---|
| `User` / `users` | Integer `id`; unique indexed `email` (max 254); `password_hash`; `created_at`, `updated_at` | One-to-many lists and sessions. ORM cascade is `all, delete-orphan`; database child FKs use `ON DELETE CASCADE`. |
| `TaskList` / `task_lists` | Integer `id`; indexed `user_id` FK; `name` (max 100); `created_at`, `updated_at` | Belongs to one user; one-to-many tasks. ORM cascade `all, delete-orphan`; task FK uses `ON DELETE CASCADE`. |
| `Task` / `tasks` | Integer `id`; indexed `list_id` FK; `title` (max 500); `is_completed` Boolean default false; `created_at`, `updated_at` | Belongs to one list. Deleting a list removes its tasks. |
| `UserSession` / `sessions` | Integer `id`; indexed `user_id` FK; unique indexed SHA-256 `token_hash`; `csrf_token`; `created_at`, `expires_at` | Belongs to user; deleting user removes sessions. Raw session token is not stored in this table. |

Timestamps are UTC-aware datetimes in model definitions. SQLite may return a naive expiry datetime, which session lookup treats as UTC. List counts are computed from task rows at request time; `open_tasks = total_tasks - completed_tasks`.

**Ownership enforcement (verified):** list routes resolve the current user from the session and filter list operations by `TaskList.user_id`. Nested task operations first check that the requested list belongs to that user. Individual task routes join through the parent list and filter by owner. A foreign user's list/task is reported as 404.

## 5. Authentication architecture

### Verified behavior

- `POST /api/auth/register` creates the user, hashes the password with Argon2id, creates a server-side session, sets the session cookie, and returns user data plus a CSRF token. Successful registration is immediately authenticated; there is no separate email verification step.
- `POST /api/auth/login` verifies the password and creates a new session. Unknown-email login performs a dummy Argon2 verification to reduce timing differences; both unknown email and wrong password return the same 401 message.
- `GET /api/auth/me` returns the session's user and current CSRF token.
- `POST /api/auth/logout` requires a valid session and CSRF token, deletes the server-side session, expires the cookie, and returns 204.
- Sessions expire after `SESSION_DAYS` (default 7). Expired sessions are deleted when looked up. There is no refresh-token endpoint.
- Cookie name: `daymark_session`; attributes: `HttpOnly`, `Path=/`, `SameSite=Lax`, `Max-Age` from session duration, and `Secure` only when `ENVIRONMENT=production`.
- Cookie contains a cryptographically random opaque token. Only its SHA-256 digest is persisted in `sessions`. This is server-side cookie session auth, not JWT.
- Password minimum is 8 characters at registration; maximum is 128. Login accepts 1–128 characters. Password hashes are omitted from response schemas.
- Authentication dependency returns `401 {"detail":"Not signed in"}` if session is absent/invalid/expired. Authenticated unsafe methods missing or failing CSRF receive 403.

### Frontend request requirements

1. Send `credentials: "include"` on requests so the browser stores/sends `daymark_session`.
2. After registration or login, retain `csrf_token` in memory. On page load/session restoration, call `/api/auth/me`; retain its returned token as the current CSRF token.
3. Include `X-CSRF-Token: <csrf_token>` on every authenticated POST, PATCH, or DELETE. This includes logout. GET requests do not need it.
4. Treat 401 from `/api/auth/me` as signed out. Treat 403 on writes as a CSRF/session-state problem; refresh `/me` once to get the current token, then show an error if still rejected.
5. Do not put credentials or session tokens in localStorage. JavaScript cannot read the HttpOnly session cookie; the CSRF token is intentionally returned in JSON and can stay in application memory.

Registration/login do not require an existing session or CSRF token. They do set the cookie and return the token needed for subsequent writes.

## 6. Complete API endpoint inventory

All request bodies are JSON. For JSON routes, send `Content-Type: application/json`. Authenticated routes require the session cookie; state-changing routes additionally require `X-CSRF-Token`. The API does not require an Authorization/Bearer header.

### Authentication

| Method and URL | Auth / headers | Request body | Success |
|---|---|---|---|
| `POST /api/auth/register` | Public; JSON content type; no CSRF | `{"email":"ama@example.com","password":"secret123"}` | `201` `{"user":{"id":1,"email":"ama@example.com","created_at":"<ISO datetime>"},"csrf_token":"<opaque csrf value>"}`; sets HttpOnly session cookie |
| `POST /api/auth/login` | Public; JSON content type; no CSRF | `{"email":"ama@example.com","password":"secret123"}` | `200`, same `AuthOut` shape as registration; sets new session cookie |
| `GET /api/auth/me` | Session cookie; no CSRF | None | `200`, same `AuthOut` shape |
| `POST /api/auth/logout` | Session cookie + `X-CSRF-Token` | No body | `204`, empty response; invalidates session and clears cookie |

Registration returns 409 for an existing normalized email. Login returns 401 with `{"detail":"Incorrect email or password"}` for either unknown email or wrong password. Invalid input returns 422. Protected `/me` returns 401 when signed out.

### Task lists

| Method and URL | Auth / headers | Request body | Success |
|---|---|---|---|
| `GET /api/lists` | Session cookie | None | `200` dashboard: `{"lists":[{"id":1,"name":"School","total_tasks":3,"completed_tasks":1,"open_tasks":2,"created_at":"<ISO datetime>","updated_at":"<ISO datetime>"}],"total_tasks":3,"completed_tasks":1,"open_tasks":2}` |
| `POST /api/lists` | Session cookie + CSRF | `{"name":"School"}` | `201` one `ListOut` object with counts and timestamps |
| `GET /api/lists/{list_id}` | Session cookie | None | `200` one `ListOut` object with counts and timestamps |
| `PATCH /api/lists/{list_id}` | Session cookie + CSRF | `{"name":"University"}` | `200` updated `ListOut` |
| `DELETE /api/lists/{list_id}` | Session cookie + CSRF | None | `204`, empty response; contained tasks are deleted by cascade |

Names are trimmed and must contain at least one non-whitespace character; maximum 100 characters. A list not owned by the current user returns 404 `{"detail":"List not found"}`. Lists are ordered by creation time, then ID.

### Tasks

| Method and URL | Auth / headers | Request body | Success |
|---|---|---|---|
| `GET /api/lists/{list_id}/tasks` | Session cookie | None | `200` JSON array of task objects; outstanding tasks sort before completed tasks, then by creation time and ID |
| `POST /api/lists/{list_id}/tasks` | Session cookie + CSRF | `{"title":"Read chapter"}` | `201` one task object |
| `PATCH /api/tasks/{task_id}` | Session cookie + CSRF | Edit: `{"title":"Read chapter 4"}`; complete: `{"is_completed":true}`; reopen: `{"is_completed":false}`. Both fields may be sent together. | `200` updated task object |
| `DELETE /api/tasks/{task_id}` | Session cookie + CSRF | None | `204`, empty response |

Task response shape: `{"id":7,"list_id":1,"title":"Read chapter","is_completed":false,"created_at":"<ISO datetime>","updated_at":"<ISO datetime>"}`. Titles are trimmed, nonblank, maximum 500 characters. PATCH with neither a title nor completion value returns 422 `{"detail":"Nothing to update"}`. Task/list ownership failures return 404 (`Task not found` or `List not found`).

### Other route

| Method and URL | Auth | Success |
|---|---|---|
| `GET /api/health` | Public | `200 {"status":"ok"}` |

### Error conventions

- Application HTTP errors generally use `{"detail":"<message>"}`.
- FastAPI/Pydantic input validation uses status 422 with a `detail` array containing field location, message, and error type. The UI should not assume every `detail` is a string.
- Unexpected exceptions are logged server-side and returned as `500 {"detail":"Something went wrong. Please try again."}`; stack traces/database details are not returned.
- Common statuses: 200, 201, 204; 401 unauthenticated; 403 CSRF failure; 404 missing/not owned; 409 duplicate registration; 422 invalid request; 500 unexpected server error.

## 7. CORS, cookies, and CSRF

`CORSMiddleware` is installed only if `CORS_ORIGINS` is nonempty. It allows exactly the comma-separated configured origins, credentials, methods GET/POST/PATCH/DELETE, and headers `Content-Type` and `X-CSRF-Token`. There is no wildcard origin configuration in the source. For a different-origin frontend, configure the precise frontend origin and use `credentials: "include"`; browser CORS preflight must be allowed by that configuration.

The simplest deployment path is same-origin: `app.main` optionally serves `frontend_dist` at `/`, while API routes remain at `/api`. For local Vite development, proxy `/api` to the backend so the browser sees a same-origin request. This avoids cross-origin cookie complications.

CSRF is enforced for every authenticated POST/PATCH/DELETE by comparing the request header to the session's CSRF token with constant-time comparison. The token comes from register/login/me JSON responses. Cookie `SameSite=Lax` provides an additional cross-site restriction, but it does not replace the explicit CSRF check. Production uses `Secure` cookies; development does not. **Inferred deployment consideration:** a frontend on a different site (not merely a different origin) may not be able to use this `SameSite=Lax` cookie as intended; prefer same-site hosting or agree a deliberate cookie/CORS configuration with backend owners.

## 8. Recommended React integration

- Centralize the API origin in configuration only if needed. Same-origin calls can use relative `/api/...` URLs; Vite can proxy `/api` to the local backend. No frontend environment variable is currently read by backend code.
- Build one `fetch` client that adds JSON headers when a body exists, uses `credentials: "include"`, parses 204 without attempting JSON parsing, handles both string and array forms of `detail`, and attaches `X-CSRF-Token` to unsafe authenticated calls.
- Keep CSRF token in an in-memory auth provider. On application startup call `GET /api/auth/me`; a 200 restores user and CSRF state, a 401 establishes signed-out state. Registration/login return authenticated user and CSRF token directly, so navigate to dashboard after success.
- On logout send the current CSRF header, then clear client auth state on 204. If logout fails, do not report success.
- Use `/api/lists` as the dashboard source: it already provides lists and global totals. `GET /api/lists/{id}` provides a list with counts; fetch `/api/lists/{id}/tasks` for details. Re-fetch affected dashboard/list data after mutations or update local state only after confirmed success.
- List edit uses PATCH `/api/lists/{id}` with `{name}`. Task edit/completion/reopen share PATCH `/api/tasks/{id}`. Deletions return 204 with no JSON body.
- Since there is no pagination or filtering, current collection responses are full result sets. No request IDs or idempotency keys are defined.

## 9. Security observations

### Verified strengths

- Argon2id hashes passwords; plaintext is not persisted or serialized. Login gives the same message for unknown email and incorrect password and performs dummy hash verification for unknown email.
- Session cookie is HttpOnly, SameSite=Lax, path-wide, time limited, and Secure in production. Raw session token is stored only in the browser cookie; DB stores a SHA-256 digest.
- Session lookup checks expiry; logout removes the server-side session, making the previous cookie unusable.
- All data routes require an authenticated user; ownership is checked on list and task queries. Tests cover cross-user reads and mutations and expect 404.
- CSRF checks protect authenticated state-changing requests; comparison is constant-time.
- User responses omit `password_hash`. Unhandled errors do not leak stack traces or database errors.
- Security headers include nosniff, frame denial, same-origin referrer policy, and HSTS in production.
- `.env` is described in `.gitignore`; this report does not reproduce any environment secret values.

### Concerns and limits

- `SECRET_KEY` is defined in settings and documented but is not referenced by the inspected application code. Current sessions rely on random opaque tokens and server-side lookup, so it is not acting as a signing key here. Confirm this is intentional before relying on it as a security control.
- Login attempts are not rate-limited (also identified in README); account lockout or throttling is absent.
- CSRF and cookie configuration require deployment-level origin coordination. Cross-site hosting with `SameSite=Lax` is a likely integration problem; prefer same-origin/same-site frontend delivery.
- CORS is disabled when `CORS_ORIGINS` is blank. A separately hosted frontend will fail browser cross-origin requests until exact origins are configured.
- The configured CORS methods exclude PUT/OPTIONS as explicit allowed methods; current app writes use POST/PATCH/DELETE, and middleware handles browser preflights against configured allowed methods.
- No password reset, email verification, or session management UI is present. These are not MVP PRD requirements.
- The `scripts/seed_demo.py` script deletes an existing account with the configured email and all its data before recreating it. It is an operationally destructive utility; use only with the intended demo identity.

## 10. Compatibility with `FRONTEND_PRD.md`

| PRD requirement | Assessment | Evidence / integration note |
|---|---|---|
| Registration and login | Supported | Endpoints exist; registration immediately creates authenticated session. Password 8–128 chars at registration, email normalized to lowercase. |
| Session restoration/current user | Supported | `GET /api/auth/me`, server-side session cookie, 7-day default expiry. |
| Logout | Supported | POST with CSRF; 204 and cookie clear. |
| Protected routes | Backend supported | All list/task routes and `/me` require session; frontend route guard remains UI responsibility. |
| Dashboard/list totals | Supported | `GET /api/lists` returns totals and per-list task counts. No display name; user output has id/email/created_at. |
| Create/rename/delete lists | Supported | POST/PATCH/DELETE. Cascade task deletion is verified by model/migration and tests. |
| List details | Supported | Extra `GET /api/lists/{id}` plus nested tasks endpoint. |
| Create/edit/complete/reopen/delete tasks | Supported | POST nested; PATCH title/boolean; DELETE individual task. |
| Outstanding counts | Supported | `open_tasks` computed and returned per list and dashboard. |
| Loading/error/empty UI, responsive design, accessibility | Frontend responsibility | Backend supplies data and errors; it does not implement these presentation requirements. |
| Confirmation before delete | Frontend responsibility | Backend performs delete immediately; UI must confirm before request. |
| Email/basic input validation | Supported server-side | Pydantic EmailStr; trim/non-empty names/titles; lengths enforced. |
| API contract/error format | Mostly clear | JSON `detail`; 422 `detail` is structured array, unlike simple string errors. |
| Cross-origin cookie integration | Conditional | Must set exact CORS origins, include credentials, and account for SameSite=Lax. Same-origin recommended. |
| Proposed route map | Supported with one extra | Proposed paths all exist; extra GET `/api/lists/{id}` exists. |
| Registration fields / confirmation | Supported with decision | Only email/password are required; password confirmation is not required by API. |
| Post-registration flow | Supported | Session established on successful register; dashboard can follow immediately. |
| Pagination/search/filters | Missing | No query parameters or paginated response contract. Out of MVP scope. |

## 11. Missing or incomplete backend functionality

**Missing relative to required MVP:** no list/task operations identified as missing. All specified CRUD and completion actions exist.

**Missing/out of scope:** password reset; email verification; third-party authentication; rate limiting; pagination; search; labels; due dates; recurring tasks; reminders; collaboration/shared lists; offline sync. These are outside the current PRD MVP except rate limiting as a security hardening item.

**Repository/deployment integration gap:** no `frontend/` source directory was present in this checkout despite README documentation referring to one. `app.main` only serves a frontend after a build exists under configured `FRONTEND_DIST` (default `frontend_dist`). Confirm frontend ownership/build/deploy wiring with the team.

## 12. Recommended frontend development sequence

1. Agree on same-origin deployment or exact development/production frontend origins; confirm cookie behavior in the chosen deployment topology.
2. Implement the API client and in-memory auth/CSRF state; handle 204, 401, 403, 422 array details, and generic 500 errors.
3. Build registration/login and session restoration against the verified request/response schemas; send the user to the dashboard after registration/login.
4. Add protected routing and logout.
5. Build dashboard from `/api/lists`, including global totals, per-list open counts, loading/error/empty states.
6. Add list create/rename/delete with confirmation, using POST/PATCH/DELETE and reflecting server results.
7. Build list details with GET list and task collection; add task creation/edit/completion/reopen/deletion and task-specific pending/error feedback.
8. Finish responsive layouts, keyboard/focus behavior, screen-reader announcements, and accessibility checks against the UI/UX spec.
9. Coordinate production static build output with backend `FRONTEND_DIST` and verify client-side route fallback plus API behavior in the deployed same-origin setup.

## Source references inspected

`app/main.py`, `config.py`, `database.py`, `deps.py`, `models.py`, `schemas.py`, `security.py`, routers under `app/routers/`, `alembic/versions/0001_initial_tables.py`, `tests/test_api.py`, `tests/conftest.py`, `requirements.txt`, `render.yaml`, `README.md`, `.env.example` (without disclosing values), `docs/FRONTEND_PRD.md`, and `docs/UI_UX_SPEC.md`.

# Daymark

Daymark is a to-do list web app built for the **ATF AI Challenge warmup exercise**.
You create an account, make task lists (School, Work, Personal…), add tasks and tick them off. Your tasks are saved online, so you see the same lists on your phone and your laptop. Nobody else can see them.

| | |
|---|---|
| **Live app** | https://daymark-ma53.onrender.com |
| **Source code** | https://github.com/sankofagroupGH/sankofa_warm_up_exercise |
| **Judge login** | See [Test account for judges](#test-account-for-judges) |

---

## What you can do

- **Accounts:** sign up with email and password, log in and log out. You stay logged in when you refresh the page.
- **Lists:** create a list, rename it, or delete it. Deleting asks you to confirm first and also removes the list's tasks.
- **Tasks:** add a task, edit its text, mark it done, reopen it, or delete it.
- **Counts:** each list shows how many tasks are still open. The dashboard shows total, completed and open tasks.
- **Privacy:** you only ever see your own lists and tasks.
- **Works everywhere:** the layout fits phones, tablets and desktops.

---

## Built with

| Part | Technology |
|---|---|
| Backend | Python 3.12, FastAPI |
| Database | PostgreSQL on Neon, through SQLAlchemy 2 (ORM) and Alembic (migrations) |
| Login and security | Argon2id password hashing, server-side sessions in an HttpOnly cookie, CSRF protection |
| Frontend | React (Vite), served by the backend from the same web address |
| Hosting | Render for the app, Neon for the database, GitHub for the code |

---

## How it works

```
 Browser (React app)
        │   calls /api/...  (same web address, login cookie sent automatically)
        ▼
 FastAPI backend
   ├── auth      → sign up, log in, log out, "who am I"
   ├── lists     → create, read, rename, delete lists
   ├── tasks     → add, edit, complete, reopen, delete tasks
   └── security  → checks who you are and that you own what you're changing
        │
        ▼
 PostgreSQL database (Neon)
```

**How your data stays private**

- Passwords are never stored as plain text. They are hashed with Argon2id, and the hash is never sent back in any response.
- Logging in creates a session on the server. The browser only holds a random token in an **HttpOnly** cookie, which JavaScript cannot read, so a malicious script can't steal it. Logging out deletes the session, so the old cookie stops working.
- Every request that changes data must also send a **CSRF token**. This stops other websites from making changes using your login.
- The server always works out who you are from your session, never from anything the browser claims. Every database query is limited to your own data.
- If you try to open someone else's list or task, the server answers **404 Not Found**. It doesn't even confirm that the item exists.

---

## Project structure

```
sankofa_warm_up_exercise/
├── app/
│   ├── main.py            # starts the app, adds security headers, serves the frontend
│   ├── config.py          # reads settings from environment variables
│   ├── database.py        # database connection
│   ├── models.py          # database tables
│   ├── schemas.py         # input checks and response shapes
│   ├── security.py        # password hashing, sessions, cookies
│   ├── deps.py            # "who is logged in", CSRF check, ownership check
│   ├── browser_security.py  # Origin / Fetch Metadata checks
│   ├── login_rate_limit.py  # login and registration rate limits
│   ├── client_ip.py         # works out the real client IP behind Render
│   ├── cleanup_sessions.py  # deletes expired sessions (run as a daily job)
│   └── routers/
│       ├── auth.py        # /api/auth/...
│       ├── lists.py       # /api/lists/...
│       └── tasks.py       # /api/tasks/...
├── alembic/               # database migrations (creates the tables)
├── scripts/seed_demo.py   # creates the judge account with sample data
├── tests/                 # automated tests
├── frontend/              # React (Vite) app source
├── docs/                  # frontend PRD, architecture, UI/UX spec, integration report
├── Dockerfile             # builds the React app and the backend into one image
├── render.yaml            # deployment settings for Render
├── requirements.txt       # Python packages
├── .env.example           # template for your settings (no real secrets)
└── README.md
```

---

## Database

| Table | What it stores |
|---|---|
| `users` | id, email (must be unique), password_hash, created_at, updated_at |
| `task_lists` | id, user_id (owner), name, created_at, updated_at |
| `tasks` | id, list_id (parent list), title, is_completed, created_at, updated_at |
| `sessions` | id, user_id, token_hash, csrf_token, expires_at |

- One user has many lists, and one list has many tasks.
- Foreign keys use `ON DELETE CASCADE`, so deleting a list deletes its tasks automatically.
- Open tasks for a list = total tasks − completed tasks.

---

## API reference

All endpoints start with `/api`. Request and response bodies are JSON.

### Authentication
| Method | Endpoint | What it does |
|---|---|---|
| POST | `/api/auth/register` | Submit registration. Body: `{"email", "password"}`. Password must be at least 8 characters. Returns the same generic `202` message whether the address is new or already registered; then log in. |
| POST | `/api/auth/login` | Log in. Body: `{"email", "password"}` |
| POST | `/api/auth/logout` | Log out and end the session |
| GET | `/api/auth/me` | Get the logged-in user and their `csrf_token` |

### Lists
| Method | Endpoint | What it does |
|---|---|---|
| GET | `/api/lists` | All your lists with task counts, plus overall totals (for the dashboard) |
| POST | `/api/lists` | Create a list. Body: `{"name"}` |
| GET | `/api/lists/{id}` | One list with its counts |
| PATCH | `/api/lists/{id}` | Rename a list. Body: `{"name"}` |
| DELETE | `/api/lists/{id}` | Delete a list and all its tasks |

### Tasks
| Method | Endpoint | What it does |
|---|---|---|
| GET | `/api/lists/{id}/tasks` | All tasks in a list, open ones first |
| POST | `/api/lists/{id}/tasks` | Add a task. Body: `{"title"}` |
| PATCH | `/api/tasks/{id}` | Edit with `{"title"}`, complete with `{"is_completed": true}`, reopen with `{"is_completed": false}` |
| DELETE | `/api/tasks/{id}` | Delete a task |

### Response codes
| Code | Meaning |
|---|---|
| 200 / 201 / 202 / 204 | Success or generic registration acknowledgement |
| 401 | Not logged in |
| 403 | CSRF token missing or wrong |
| 404 | Not found, or it isn't yours |
| 429 | Too many login or registration attempts; check `Retry-After` |
| 422 | Invalid input, such as an empty name or a bad email |

When the app runs locally, you can try every endpoint at **http://localhost:8000/docs**. This page is turned off in production.

---

## For the frontend: calling the API

1. Send every request with `credentials: "include"` so the login cookie goes along with it.
2. Login and `/api/auth/me` return a `csrf_token`. Keep it in memory and send it as the **`X-CSRF-Token`** header on every authenticated POST, PATCH and DELETE. Registration returns only a generic acknowledgement and does not create a session.
3. When the app loads, call `GET /api/auth/me`. A **401** means the user isn't logged in, so show the login page.
4. Errors look like `{"detail": "message"}`. For 422 errors, `detail` is a list of problems.

Helper you can copy:

```js
let csrf = null;

export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(csrf && method !== "GET" ? { "X-CSRF-Token": csrf } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (data?.csrf_token) csrf = data.csrf_token;
  if (!res.ok) throw Object.assign(new Error("API error"), { status: res.status, data });
  return data;
}

// Examples
// await api("/api/auth/login", { method: "POST", body: { email, password } });
// await api("/api/lists");
// await api("/api/lists", { method: "POST", body: { name: "School" } });
// await api(`/api/tasks/${id}`, { method: "PATCH", body: { is_completed: true } });
```

During development, add this to `frontend/vite.config.js` so React and the API share one address:

```js
server: { proxy: { "/api": "http://localhost:8000" } }
```

---

## Run it on your computer

You need **Python 3.11 or newer** and **Git**.

**1. Get the code**
```bash
git clone https://github.com/sankofagroupGH/sankofa_warm_up_exercise.git
cd sankofa_warm_up_exercise
```

**2. Create a virtual environment and install packages**

Windows:
```bat
python -m venv .venv
.venv\Scripts\activate
python -m pip install -r requirements.txt
```

Mac / Linux:
```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

**3. Add your settings**

Copy `.env.example` to a new file called `.env` and fill it in:
```
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require
SECRET_KEY=any-long-random-text
ENVIRONMENT=development
```
To generate a secret key:
```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```
If you leave out `DATABASE_URL`, the app uses a local SQLite file instead, which is fine for quick testing.

**4. Create the database tables**
```bash
python -m alembic upgrade head
```

**5. Start the app**
```bash
python -m uvicorn app.main:app --reload
```
Open **http://localhost:8000/docs** to try the API.

**6. Run the tests (optional)**
```bash
python -m pytest -q
```
The tests cover generic registration acknowledgements, registration and login rate limits, validation redaction, session lifetime and cleanup, Origin/Fetch Metadata checks, login and logout, CSRF protection, the full list/task flow, and user data isolation.

---

## Settings (environment variables)

| Name | Needed? | What it does |
|---|---|---|
| `DATABASE_URL` | Yes | Postgres connection string from Neon |
| `SECRET_KEY` | Yes | Long random secret |
| `ENVIRONMENT` | Yes | Set to `production` on Render. This turns on secure cookies and HTTPS-only headers, and hides `/docs`. |
| `SESSION_DAYS` | No | How many days a login lasts (default 7) |
| `LOGIN_RATE_LIMIT_WINDOW_SECONDS` | No | Login attempt window (default 900 seconds) |
| `LOGIN_RATE_LIMIT_PAIR_MAX_ATTEMPTS` | No | Maximum login attempts for one IP/email pair in the window (default 5) |
| `LOGIN_RATE_LIMIT_IP_MAX_ATTEMPTS` | No | Maximum login attempts per IP in the window (default 60) |
| `REGISTRATION_RATE_LIMIT_WINDOW_SECONDS` | No | Registration attempt window (default 3600 seconds) |
| `REGISTRATION_RATE_LIMIT_PAIR_MAX_ATTEMPTS` | No | Maximum registration attempts for one IP/email pair in the window (default 3) |
| `REGISTRATION_RATE_LIMIT_IP_MAX_ATTEMPTS` | No | Maximum registration attempts per IP in the window (default 10) |
| `CLIENT_IP_SOURCE` | Production: `render` | Uses Render's appended rightmost `X-Forwarded-For` address; local default is `socket` |
| `CORS_ORIGINS` | No | Only needed if the frontend is hosted at a different address |
| `FRONTEND_DIST` | No | Folder holding the built React app (default `frontend_dist`) |

`.env` is listed in `.gitignore` and is never committed. Only `.env.example`, which has no real secrets, is in the repo.

In production, `SECRET_KEY` must be non-empty, non-default, and stable across all app workers and redeploys. Render generates it from `render.yaml`; retain it when deploying. Rotation changes the HMAC namespace used by the login and registration throttle buckets, so old counters no longer match new requests and are pruned after expiry. Session cookie tokens are random credentials and are not derived from this key.

---

## Database migrations

```bash
python -m alembic upgrade head                                   # create or update tables
python -m alembic revision --autogenerate -m "describe change"   # after editing models.py
```

---

## Deployment (Render + Neon)

1. **Database:** create a project on [neon.tech](https://neon.tech) and copy the connection string.
2. **Frontend build:** Render's Docker build runs `npm ci` and `npm run build`, then copies Vite's `dist/` output into the FastAPI image as `frontend_dist/`.
3. **Render:** go to **New + → Blueprint**, pick this repo, and add the Neon string as `DATABASE_URL`. `render.yaml` generates `SECRET_KEY` and sets the production and Render client-IP modes.
4. **Start-up:** each deploy runs `alembic upgrade head` before Uvicorn. Render provides HTTPS automatically.
5. **Check:** open `https://daymark-ma53.onrender.com/api/health`. It should show `{"status": "ok"}`.
6. **Expired session cleanup:** configure a daily Render Cron Job using the same production `DATABASE_URL`, `ENVIRONMENT=production`, and the web service's `SECRET_KEY`; use Docker command `python -m app.cleanup_sessions`. Store/reuse secrets through Render's environment configuration, never in the repository. The command deletes only sessions whose indexed `expires_at` is past. A scheduled job is not included in `render.yaml`, so it must be set up separately.
7. **Judge account:** Render's free plan has no Shell, so run the seed script from your own computer with `.env` pointing at the production Neon database:
   ```bat
   :: Windows (cmd)
   set DEMO_EMAIL=judge@daymark.app
   set DEMO_PASSWORD=your-password
   python -m scripts.seed_demo
   ```
   ```bash
   # Mac / Linux
   DEMO_EMAIL=judge@daymark.app DEMO_PASSWORD='your-password' python -m scripts.seed_demo
   ```
   The script deletes and recreates that account, so never point it at a real user's email.

---

## Test account for judges

| | |
|---|---|
| **App** | https://daymark-ma53.onrender.com |
| **Email** | judge@daymark.app |
| **Password** | `Daymark-Judge-2026` |

The account has 3 lists (Work, Personal, Reading) with a mix of open and completed tasks.

---

## Known limitations

- Password reset, email verification, and Google or GitHub login are not built yet. There is no email delivery provider configured; do not present registration as email-verified. Before adding verification, choose an email provider, a verified sender/domain, delivery credentials, and a token-expiration/resend policy.
- Registration and login are rate-limited using shared database counters, but registration is not proof of control of the submitted email address.
- Expired sessions stop authenticating at their expiry time. The daily cleanup job physically removes old rows and must be provisioned separately.
- Render's free plan puts the app to sleep when nobody uses it, so the first visit after a quiet period can take about 30 seconds to load.

---

## Team

| Name | Role | GitHub |
|---|---|---|
| Fadel | Backend Developer: API, database, authentication, deployment | [@Fadel333](https://github.com/Fadel333) |
| Micson | Frontend Developer: UI/UX design, React app, Docker build | @… |
| Kwodwo Asiri Kayode Opoku | Frontend Developer: UI design | [@kay-all-day](https://github.com/kay-all-day) |
| Abdul Samiu Ali | Software Tester | [@abdulsamiuali-26](https://github.com/abdulsamiuali-26) |

---

*Built by Team Sankofa for the ATF AI Challenge.*
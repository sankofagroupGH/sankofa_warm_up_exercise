# Daymark

A personal to-do list web app for the ATF AI Challenge warmup. Users sign up, create task lists and tick off tasks on any device. Each user can see only their own data.

**Live URL:** https://YOUR-APP.onrender.com  
**Judge account:** see [Test account](#test-account)

## Features
- Register, log in and log out, with sessions that survive a page refresh
- Create, rename and delete lists (deleting a list asks for confirmation and removes its tasks)
- Add, edit, complete, reopen and delete tasks
- Open-task count for each list, plus total, completed and open counts on the dashboard
- Data stored in PostgreSQL and kept separate for each user
- Responsive interface for phone, tablet and desktop

## Tech stack
| Layer | Tech |
|---|---|
| Backend | Python 3.12, FastAPI, SQLAlchemy 2, Alembic |
| Auth | Argon2id password hashing, server-side sessions in an HttpOnly cookie, CSRF header token |
| Database | PostgreSQL (Neon) |
| Frontend | React (Vite), served by FastAPI from the same domain |
| Hosting | Render (app), Neon (database), GitHub (code) |

## Architecture
```
Browser (React)
   │  fetch /api/...  (same origin, session cookie)
FastAPI
   ├─ routers/auth.py    register · login · logout · me
   ├─ routers/lists.py   lists + tasks inside a list
   ├─ routers/tasks.py   edit / complete / delete a task
   ├─ deps.py            current user, CSRF check, ownership checks
   └─ security.py        Argon2id, session tokens, cookies
SQLAlchemy ORM → PostgreSQL
```
The app works out who the user is only from the server-side session. Every list and task query filters on `user_id = current user`. A request for another user's data gets a **404**, so IDs don't reveal whether that data exists.

## Database
| Table | Key fields |
|---|---|
| `users` | id, email (unique), password_hash, created_at, updated_at |
| `task_lists` | id, user_id → users (ON DELETE CASCADE), name, timestamps |
| `tasks` | id, list_id → task_lists (ON DELETE CASCADE), title, is_completed, timestamps |
| `sessions` | id, user_id → users, token_hash (SHA-256), csrf_token, expires_at |

## API
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create account `{email, password}` (password ≥ 8 chars) |
| POST | `/api/auth/login` | Log in `{email, password}` |
| POST | `/api/auth/logout` | End session |
| GET | `/api/auth/me` | Current user + `csrf_token` |
| GET | `/api/lists` | `{lists:[{id,name,total_tasks,completed_tasks,open_tasks}], total_tasks, completed_tasks, open_tasks}` |
| POST | `/api/lists` | Create list `{name}` |
| GET | `/api/lists/{id}` | One list with counts |
| PATCH | `/api/lists/{id}` | Rename `{name}` |
| DELETE | `/api/lists/{id}` | Delete list and its tasks |
| GET | `/api/lists/{id}/tasks` | Tasks in a list (open first) |
| POST | `/api/lists/{id}/tasks` | Add task `{title}` |
| PATCH | `/api/tasks/{id}` | `{title}` to edit, `{is_completed: true/false}` to complete/reopen |
| DELETE | `/api/tasks/{id}` | Delete task |

Interactive docs are at `/docs` when running locally (hidden in production).

### Calling the API from the frontend
1. Send every request with `credentials: "include"`.
2. Login, register and `/api/auth/me` return a `csrf_token`. Keep it in memory and send it as the `X-CSRF-Token` header on every POST, PATCH and DELETE.
3. On app load, call `GET /api/auth/me`. A **401** means not signed in, so redirect to login.
4. Errors come back as `{ "detail": "..." }`. For validation errors (422), `detail` is a list.

```js
let csrf = null;
async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(csrf && method !== "GET" ? { "X-CSRF-Token": csrf } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (data?.csrf_token) csrf = data.csrf_token;
  if (!res.ok) throw Object.assign(new Error("API error"), { status: res.status, data });
  return data;
}
```
For local development, add a proxy to `vite.config.js` so the frontend and API share one origin:
```js
server: { proxy: { "/api": "http://localhost:8000" } }
```

## Run locally
```bash
git clone https://github.com/Fadel333/atf-todo-warmup.git
cd atf-todo-warmup
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # then set DATABASE_URL and SECRET_KEY
alembic upgrade head        # create the tables
uvicorn app.main:app --reload
```
Open http://localhost:8000/docs. With no `DATABASE_URL` set, the app falls back to a local SQLite file, which is fine for quick testing.

### Environment variables
| Name | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string (Neon's `postgresql://...` works as is) |
| `SECRET_KEY` | Random secret for production |
| `ENVIRONMENT` | `production` turns on Secure cookies, HSTS and hides `/docs` |
| `SESSION_DAYS` | Session lifetime in days (default 7) |
| `CORS_ORIGINS` | Only needed if the frontend runs on another origin |
| `FRONTEND_DIST` | Folder with the built React app (default `frontend_dist`) |

### Migrations
```bash
alembic upgrade head                                   # apply
alembic revision --autogenerate -m "describe change"   # after changing models.py
```

### Tests
```bash
pytest -q
```
The tests cover registration, duplicate and empty input, login and logout, killing the session cookie, CSRF, the full list and task flow, open-task counts, and cross-user access attempts.

## Deploy (Render + Neon)
1. Create a Neon project and copy its connection string.
2. Build the frontend (`npm run build`) and copy the `dist/` folder into this repo as `frontend_dist/`. Commit it, or build it in Render's build command.
3. In Render, create a new Blueprint from this repo (it reads `render.yaml`) and set `DATABASE_URL`.
4. Each start runs `alembic upgrade head`, then Uvicorn. Render provides HTTPS.
5. Create the judge account (in the Render Shell):
   ```bash
   DEMO_EMAIL=judge@daymark.app DEMO_PASSWORD='choose-one' python -m scripts.seed_demo
   ```

## Test account
- **Email:** judge@daymark.app
- **Password:** _(fill in)_

It contains 3 lists with a mix of open and completed tasks.

## Known limitations
- No password reset or social login yet (stretch goals).
- There is no rate limiting on login attempts.
- Render's free tier sleeps when idle, so the first request can take around 30 seconds.

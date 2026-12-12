# Daymark Frontend Architecture

**Status:** Architecture proposal; implementation has not started.  
**Scope:** React frontend that integrates with the existing FastAPI backend without changing it.  
**Source of truth:** `FRONTEND_PRD.md`, `UI_UX_SPEC.md`, and `BACKEND_INTEGRATION_REPORT.md`.

## 1. Architecture overview

Build a single-page application using React, Vite, JavaScript, React Router, and CSS. Keep route composition in `app/`, screen-level orchestration in `pages/`, reusable visual elements in `components/`, and backend communication in `services/`. Use React context for signed-in user/session state and lightweight hooks for page data and mutations. Do not add a global state library or data-fetching dependency for the MVP.

The browser authenticates through the backend's **server-side session cookie**. It is an opaque `daymark_session` cookie set by FastAPI with `HttpOnly`, `SameSite=Lax`, and `Secure` in production. It is not a JWT and must not be read or copied into JavaScript storage. The backend separately returns a CSRF token in JSON; keep that token in memory and send it as `X-CSRF-Token` for authenticated POST, PATCH, and DELETE requests.

Prefer same-origin requests: locally use Vite's `/api` proxy, and in production let the backend serve the Vite build from `frontend_dist` where the deployment supports it. Cross-origin deployment requires an exact backend `CORS_ORIGINS` entry, `credentials: "include"`, and confirmation that the cookie's `SameSite=Lax` behavior works for the selected domains.

## 2. Repository findings and boundaries

The inspected checkout contains the backend and `docs/`, but no `frontend/` directory or frontend package manifest. This proposal therefore defines the frontend layout to establish when implementation is approved. The backend already has the routes and static SPA fallback needed for the MVP. Do not modify backend models, routes, dependencies, authentication, configuration, or deployment settings as part of frontend work.

Verified integration contract:

- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
- Lists: `GET/POST /api/lists`, `GET/PATCH/DELETE /api/lists/{list_id}`.
- Tasks: `GET/POST /api/lists/{list_id}/tasks`, `PATCH/DELETE /api/tasks/{task_id}`.
- Public health check: `GET /api/health` (not needed for normal user flows).
- All endpoints and payloads are described in `BACKEND_INTEGRATION_REPORT.md`; do not add guessed routes.

## 3. Proposed folder structure

```text
frontend/
  index.html
  package.json
  vite.config.js
  .env.example
  src/
    app/
      App.jsx
      router.jsx
    assets/
    components/
      common/
        Button.jsx
        TextField.jsx
        InlineAlert.jsx
        LoadingState.jsx
        EmptyState.jsx
        ConfirmDialog.jsx
      navigation/
        AppShell.jsx
        PrimaryNavigation.jsx
        AccountMenu.jsx
      lists/
        ListCard.jsx
        ListForm.jsx
        ListActions.jsx
      tasks/
        TaskComposer.jsx
        TaskItem.jsx
        TaskEditor.jsx
        TaskSection.jsx
    context/
      AuthContext.jsx
    hooks/
      useAuth.js
      useDashboard.js
      useListDetails.js
    layouts/
      PublicLayout.jsx
      AuthenticatedLayout.jsx
    pages/
      LoginPage.jsx
      RegisterPage.jsx
      DashboardPage.jsx
      ListDetailsPage.jsx
      NotFoundPage.jsx
    services/
      apiClient.js
      authService.js
      listService.js
      taskService.js
    styles/
      tokens.css
      global.css
      components.css
    utils/
      errors.js
      validation.js
      formatters.js
    main.jsx
```

Names may be adjusted to established conventions when implementation begins, while preserving the separation of concerns. Keep CSS close to the current project convention; the above central stylesheets are a starting point, not a requirement to introduce a styling framework. Lucide React is the preferred icon set from the requested stack; use it for supplementary icons with visible labels and accessible names, not as a reason to add icons to every action.

### Folder responsibilities

| Folder/file | Owns |
|---|---|
| `app/` | Router definition, route guards, app-level composition and providers. |
| `assets/` | Local static assets such as the approved wordmark; no backend or runtime state. |
| `components/` | Reusable, mostly presentation-focused controls and domain components grouped by common, navigation, lists, and tasks. |
| `context/` | Cross-route authentication/session state only. |
| `hooks/` | Reusable view-level orchestration for auth, dashboard, list details, and request lifecycle. |
| `layouts/` | Shared public and authenticated page frames. |
| `pages/` | Route-level screens that compose components and hooks. |
| `services/` | Fetch client and endpoint-specific API methods; the only layer that knows API paths and headers. |
| `styles/` | CSS tokens, resets/global rules, responsive layout, and shared component styling. |
| `utils/` | Pure validation, error normalization, and formatting helpers. |
| `main.jsx` | Browser entry point, React root, router/provider mounting, and global style imports. |

## 4. Layer and component responsibilities

### Application and layouts

- `main.jsx`: mount React, import global styles, and wrap the app in `BrowserRouter` and `AuthProvider`.
- `app/router.jsx`: declare public and protected routes and route fallbacks.
- `App.jsx`: render the router and any app-wide status region.
- `PublicLayout`: centered, responsive authentication surface with Daymark identity.
- `AuthenticatedLayout` / `AppShell`: authenticated navigation, account menu, and page content. At desktop widths use the specified sidebar/content layout; at mobile widths use the compact top bar/navigation pattern.

### Pages

- `LoginPage`: email/password form, local required/email checks, pending state, accessible error feedback, registration link, and post-login redirect.
- `RegisterPage`: email/password form; password confirmation may be included as a frontend usability check but is not sent to the API. Enforce backend's 8â€“128 character password rule in client feedback while treating server validation as authoritative.
- `DashboardPage`: request dashboard data, show total/completed/outstanding counts and personal lists, and coordinate create/rename/delete list actions.
- `ListDetailsPage`: load one list and its tasks; create/edit/complete/reopen/delete tasks; offer list rename/delete actions and appropriate return navigation.
- `NotFoundPage`: accessible route fallback with a path back to dashboard or sign-in.

### Reusable components

- `Button` and `TextField`: shared visual states, disabled/loading behavior, persistent labels, focus visibility, and semantic markup.
- `InlineAlert`, `LoadingState`, and `EmptyState`: consistent and announced feedback for failed, pending, and empty content.
- `ConfirmDialog`: shared accessible delete confirmation; identifies the list/task, names the consequence only as verified, traps focus, restores focus, supports keyboard operation, and exposes pending/error state.
- `ListCard`, `ListForm`, `ListActions`: list display and create/rename actions; use the returned `open_tasks` count.
- `TaskComposer`, `TaskItem`, `TaskEditor`, `TaskSection`: task creation and task-row actions. Completion remains reversible; completed tasks remain discoverable.
- `PrimaryNavigation` and `AccountMenu`: active navigation indication, user email, and logout.

All essential actions need visible labels or accessible names. Do not make task controls hover-only or use color as the sole signal. Follow the UI/UX spec's calm green palette, responsive layouts, 44px practical touch targets, reduced-motion behavior, and WCAG 2.2 AA goal.

### Hooks, context, and services

- `AuthContext`: current user, CSRF token, `authStatus` (`loading`, `authenticated`, `anonymous`), and auth actions. Do not put list/task data here.
- `useAuth`: small consumer hook around the context.
- `useDashboard`: dashboard loading/data/error and list mutations; refresh counts after successful mutations.
- `useListDetails`: list/task loading/data/error and task/list mutations; keep mutation pending state localized.
- `authService`, `listService`, `taskService`: endpoint-specific methods and payload types documented in plain JavaScript through naming/JSDoc if useful. Components should not build API URLs or headers directly.
- `utils/errors.js`: turn string `detail`, validation-array `detail`, network failures, and unknown errors into safe user-facing messages.
- `utils/validation.js`: usability checks that mirror known backend constraints; backend remains authoritative.

## 5. Application state management

Use React state and context without a global state package for the MVP. State belongs at the narrowest layer that needs it:

- `AuthContext` owns only session restoration status, authenticated user, in-memory CSRF token, and auth actions.
- Page hooks own fetched dashboard or list/task data, request status, and mutation status for that screen.
- Forms and dialogs own transient input, validation, and open/closed state locally. Preserve non-sensitive form values after recoverable failures; never persist passwords.
- Derive display-only values when possible. Use backend-returned totals (`total_tasks`, `completed_tasks`, `open_tasks`) as authoritative; do not duplicate these in a separate global store.
- On successful mutations, update the affected page state from the response or re-fetch the relevant resource. Do not update counts as saved before server success.
- On unmount or route change, ignore stale responses or cancel safe in-flight reads with `AbortController`; do not automatically retry writes.

Each page data hook should expose a predictable shape such as `{data, status, error, reload}` and mutation functions with localized pending/error state. This keeps pages readable without introducing another state abstraction prematurely.

## 6. Required application pages

The MVP route screens are registration, login, dashboard, and individual list details, plus a not-found fallback. Registration collects email and password; a confirmation field, if shown, is client-only and is not part of the API body. The dashboard uses the `/api/lists` aggregate response. List details uses `/api/lists/{list_id}` and `/api/lists/{list_id}/tasks`. No screen should imply unsupported account settings, password reset, search, due dates, or other out-of-scope features.

## 7. Reusable components and interaction rules

Use reusable controls from the structure above for consistent loading, disabled, validation, focus, and destructive-action behavior. Prefer semantic buttons and links over clickable generic containers. Lucide icons should be decorative when adjacent text already communicates the action (`aria-hidden`); icon-only controls must receive a clear accessible label and tooltip. Task completion should have a task-specific accessible name and remain reversible. List/task deletion must use the shared confirmation dialog before making the API request.

## 8. Session restoration, protected routes, and authentication

React Router should expose `/login` and `/register` publicly, `/` as the protected dashboard, and `/lists/:listId` as protected list details, with a not-found fallback. The protected route waits during session restoration, then renders for an authenticated user or redirects to `/login` with the attempted internal route in router state. After login or registration, return to that route when present; otherwise go to `/`. Never accept an external redirect destination.

The authentication flow is based on the actual backend session cookie, not a token-based client auth scheme. On startup `/api/auth/me` restores the user and CSRF token; the browser sends the HttpOnly cookie automatically when `credentials: "include"` is set. A 401 marks the user anonymous, while network/5xx failures remain a retryable session-check error. Protected routes wait during restoration, redirect anonymous users to login with the intended internal path, and return them there after successful authentication. Logout uses POST plus CSRF; clear client auth state only after a successful 204 response.

Never inspect, copy, or store `daymark_session`; never store passwords or session credentials in localStorage/sessionStorage. The CSRF token is held in memory only and is reloaded from `/api/auth/me` after refresh.

## 9. Centralized API service, CSRF, and error handling

The centralized Fetch client uses `credentials: "include"`, JSON request headers when a body exists, and the optional `VITE_API_BASE_URL`. It adds `X-CSRF-Token` for authenticated POST/PATCH/DELETE calls, parses 204 as an empty success, and normalizes JSON errors. Public register/login calls do not need a CSRF token. API modules map only the routes listed in this document's verified contract; components never construct endpoint URLs themselves.

Endpoint service methods map to the actual API as follows: `authService.register` → `POST /api/auth/register`; `login` → `POST /api/auth/login`; `me` → `GET /api/auth/me`; `logout` → `POST /api/auth/logout`; `listService.getDashboard` → `GET /api/lists`; `getList` → `GET /api/lists/{list_id}`; `create` → `POST /api/lists`; `rename` → `PATCH /api/lists/{list_id}`; `remove` → `DELETE /api/lists/{list_id}`; `taskService.getForList` → `GET /api/lists/{list_id}/tasks`; `create` → `POST /api/lists/{list_id}/tasks`; `update` → `PATCH /api/tasks/{task_id}`; `remove` → `DELETE /api/tasks/{task_id}`. Payloads and response schemas are those documented in `BACKEND_INTEGRATION_REPORT.md`.

The CSRF token comes from register, login, or `/api/auth/me`. On 403, refresh `/api/auth/me` once; do not automatically replay a mutation. If the refresh is 401, clear auth state and redirect through the protected-route flow. Handle 422 `detail` as either a string or a validation array, map known fields to inline feedback, and show safe general feedback for unknown issues. Do not display raw exceptions or stack traces.

## 10. Loading, error, and empty states

Pages must distinguish initial loading, empty data, request failure, and successful mutation. A failed dashboard request must never appear as zero totals. A user with no lists receives a clear create-list action. A list with no tasks retains the task composer and shows a useful empty message. A list with completed tasks and no outstanding work is distinct from a never-used list. Mutation pending states remain localized to the affected form/item, guard duplicate activation, preserve safe input on failure, and announce status/errors accessibly. See the error mapping above for 401/403/404/409/422/500 behavior.

## 11. Responsive design implementation

Implement mobile-first CSS using the UI/UX spec's content-driven breakpoints (suggested phone below 640px, tablet 640â€“1023px, desktop 1024px and above). At narrow widths use one content column, a compact navigation header/menu, stacked summary cards, full-width forms, and no hover-only actions. At desktop widths use the persistent sidebar and bounded content width. Ensure dialogs fit within viewport height and scroll internally when needed. Verify 320 CSS px width, browser zoom/reflow, long emails/list names/task titles, and no unnecessary horizontal scrolling. Use the specified palette and spacing as starting tokens, then check actual contrast for text, controls, focus, and disabled states.

## 12. Accessibility considerations

Target WCAG 2.2 AA per the UI/UX spec. Use landmarks and logical heading order; add a skip link if navigation precedes main content. Every field has a persistent programmatic label, associated description/error, and visible focus. Use semantic buttons/forms/links, keyboard-operable menus and dialogs, focus containment/restoration for confirmation dialogs, and Escape dismissal when no mutation is in progress. Announce asynchronous feedback with status or alert semantics. Do not communicate state by color alone; pair completion/error/selection with text or semantic cues. Respect reduced-motion preferences, browser zoom, and text reflow. Ensure Lucide icon-only controls have accessible names and are not the sole source of meaning.

## 13. Frontend testing strategy

The PRD calls for tests of form validation, session state and route protection, list/task actions, loading/error/empty states, responsive behavior, and keyboard accessibility. Recommended levels:

1. **Unit tests:** pure validation, error normalization (including string and array `detail`), and formatting helpers.
2. **Component tests:** auth forms, shared controls, confirmation dialog focus behavior, task completion/editor interactions, and status announcements.
3. **Integration tests:** router behavior for loading/authenticated/anonymous states; API service request method, URL, JSON, credentials, CSRF header, 204 parsing, and error handling using mocked Fetch responses.
4. **End-to-end/manual checks:** registration/login/session restoration/logout and complete list/task flows against a test backend; responsive checks at representative phone/tablet/desktop widths; keyboard-only and screen-reader spot checks.

Vitest and React Testing Library with `user-event` are suitable for the first three levels if they align with team conventions. Playwright is an optional end-to-end choice. These are recommendations only: do not install dependencies or run tests as part of architecture planning. Avoid putting real user passwords or production secrets in test fixtures.

## 14. Backend integration sequence

1. Agree on same-origin versus separate-origin hosting and verify the exact development/production origins and cookie behavior. The backend enables CORS only for configured origins and uses `SameSite=Lax`.
2. Build the API client and services from the verified endpoint contract; confirm cookie credentials, CSRF header handling, 204, and error formats.
3. Build auth context, startup `/api/auth/me` restoration, login/register, protected routing, and logout.
4. Build the dashboard from `/api/lists`, including counts and list management.
5. Build list details and task management from the existing list/task endpoints.
6. Complete loading/error/empty states, responsive design, accessibility, and the agreed frontend tests.
7. Verify production build output and client-side route fallback with the backend deployment owner before release.

No API changes are assumed. Outstanding confirmation with backend/deployment owners is limited to deployment topology, exact configured origins if cross-origin, and production build/static-serving coordination. Password recovery, pagination, and filtering are not available and are outside the MVP.

## 15. Environment variables and deployment considerations

Use `VITE_API_BASE_URL` as the optional public API origin. Leave it empty for same-origin calls or the Vite proxy. Because Vite exposes `VITE_` values in browser code, it must contain only a public origin, never a secret. Keep local env files out of version control; include a safe `.env.example` with a blank or non-secret example value.

For local development, proxy `/api` from Vite to the local FastAPI service (the repository README documents `http://localhost:8000`). For same-origin production, build the frontend and provide its output in the backend's configured `FRONTEND_DIST` (default `frontend_dist`); the backend includes a React Router SPA fallback. Do not change backend deployment settings as part of frontend implementation without separate team authorization.

If frontend and API are deployed on different origins, the API base must be set at build time and the backend must list the precise frontend origin in `CORS_ORIGINS` with credentials enabled. The browser must use `credentials: "include"`; validate preflight requests and confirm the cookie remains usable with `SameSite=Lax`. A different site may require backend cookie/deployment decisions, so same-origin or same-site hosting is preferred. Ensure SPA deep links reach the application entry point and `/api/*` remains routed to FastAPI.

## 16. Implementation sequence

1. Establish the Vite/React JavaScript app and deployment agreement; install dependencies only after implementation is approved.
2. Add CSS tokens, global layout, fonts/system stack, and accessible common controls.
3. Implement centralized Fetch client and verified auth/list/task services.
4. Implement auth context, session restoration, CSRF lifecycle, and protected routing.
5. Build login and registration screens with validation and error states.
6. Build authenticated shell and dashboard/list management.
7. Build list details and task operations.
8. Complete responsive/accessibility work and the agreed unit/component/integration/E2E checks.
9. Confirm deployment origin, CORS/cookie behavior, frontend build path, and SPA route fallback with backend owners.

## 17. Explicit non-goals and contract safeguards

- No backend changes, database changes, route changes, dependency changes, or environment edits.
- No JWT, bearer token, localStorage session storage, invented endpoints, or password reset flow.
- No pagination, search, reminders, due dates, collaboration, or offline support in this MVP.
- No dependency installation or frontend implementation is included in this architecture document.

Implementation should begin only after this architecture is reviewed and approved.


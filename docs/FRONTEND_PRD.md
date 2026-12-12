# Daymark Frontend Product Requirements Document

**Status:** Draft, pending agreement on API and session details  
**Product:** Daymark, a personal task management web application  
**Frontend recommendation:** React, Vite, JavaScript, React Router, and CSS

## 1. Product overview

Daymark lets registered users manage personal task lists and tasks across devices. The frontend provides authentication screens, a dashboard, list management, and task management. It communicates with a separately developed backend through JSON APIs.

## 2. Frontend goals and objectives

- Provide a clear, responsive interface for creating and managing lists and tasks.
- Support registration, login, session verification, and logout through the backend.
- Protect authenticated screens and show useful loading, empty, and error states.
- Keep API communication separate from UI components so backend changes are easier to accommodate.
- Meet accessibility requirements for keyboard, assistive technology, and visual contrast.

## 3. Target users

People who want a straightforward personal task manager. The MVP assumes each user sees and manages only their own lists and tasks; the backend must enforce that ownership.

## 4. Frontend scope

**In scope:** registration and login interfaces; session-aware navigation; protected routes; dashboard; list and task operations; responsive layouts; accessible forms and controls; API integration readiness.

**Out of scope for the MVP:** collaboration and shared lists, reminders, recurring tasks, due dates, search, labels, offline synchronization, and third-party integrations.

## 5. Mandatory MVP features

1. Register and log in.
2. Maintain and verify the user's session; log out.
3. Protect authenticated routes.
4. Display dashboard totals and personal lists.
5. Create, rename, and delete lists with confirmation.
6. Create, edit, complete, reopen, and delete tasks.
7. Display outstanding task counts.
8. Support mobile, tablet, and desktop layouts.
9. Handle backend loading and failure states.

## 6. Functional requirements

- Validate required fields and basic email format before submission. The backend remains authoritative for validation.
- Disable or otherwise guard submit actions while a request is in progress.
- Display backend errors in clear, accessible form feedback.
- Refresh relevant list and task counts after successful changes.
- Ask for confirmation before deleting a list or task; identify the item in the confirmation.
- Do not assume response fields or error formats until the backend contract is agreed.
- Provide empty states with a clear next action when the user has no lists or a list has no tasks.

## 7. Required application screens

### Registration

**Purpose:** Create an account.  
**Components:** Daymark branding, email and password fields, optional confirmation field if the API requires it, submit button, login link, validation and feedback area.  
**Behavior:** Submit registration to the backend, show progress and success or failure feedback, and follow the agreed post-registration flow.

### Login

**Purpose:** Authenticate an existing user.  
**Components:** Email and password fields, submit button, registration link, validation and feedback area.  
**Behavior:** Submit credentials, show errors without exposing sensitive details, and navigate to the dashboard after successful authentication.

### Dashboard

**Purpose:** Give the user an overview and entry point to their lists.  
**Components:** Navigation, greeting, account information, total/completed/outstanding counts, list cards with outstanding counts, create-list action, logout action.  
**Behavior:** Load session and list data; show loading, empty, and error states; link each list to its details.

### List details

**Purpose:** Manage one list and its tasks.  
**Components:** List title, rename and delete actions, outstanding count, add-task form, task collection, task completion/edit/delete controls.  
**Behavior:** Load tasks for the selected list; support task changes; provide an empty state; return to the dashboard or list overview after deletion.

### Shared confirmation dialog

**Purpose:** Prevent accidental deletion.  
**Components:** Item-specific message, confirm and cancel actions.  
**Behavior:** Keyboard operable, focus managed, and only perform deletion after explicit confirmation.

## 8. User journeys and navigation flow

- **New user:** Registration → agreed post-registration destination → dashboard.
- **Returning user:** Login → dashboard.
- **Manage a list:** Dashboard → list details → create, edit, complete, reopen, or delete tasks.
- **Manage lists:** Dashboard → create, rename, or delete a list.
- **Session expired or absent:** Protected route → login; after login, return to the intended route if supported.
- **Logout:** Any authenticated screen → logout request → login screen.

## 9. UI/UX design guidelines

Use a light background, readable dark typography, and one restrained green or blue accent. Use consistent spacing, clear headings, rounded cards and buttons, and subtle interaction feedback. Keep navigation simple and avoid decorative clutter or excessive motion. Icons should supplement labeled controls rather than replace accessible names.

## 10. Responsive design requirements

- Support narrow mobile screens through desktop monitors.
- Prevent horizontal page scrolling at supported widths.
- Stack dashboard cards and forms on narrow screens.
- Keep controls usable with touch and keyboard.
- Ensure dialogs and forms fit within the viewport and remain scrollable where needed.

## 11. Component breakdown

- **Application shell:** route setup, global styles, shared layout.
- **Authentication:** `AuthLayout`, `LoginForm`, `RegisterForm`.
- **Navigation:** `AppHeader` or `AppSidebar`, account menu, logout control.
- **Dashboard:** `DashboardPage`, `SummaryCard`, `ListCard`, `CreateListForm`.
- **List details:** `ListDetailsPage`, `TaskForm`, `TaskItem`, `TaskList`.
- **Shared UI:** `Button`, `TextInput`, `LoadingState`, `ErrorMessage`, `EmptyState`, `ConfirmDialog`.
- **Session:** `AuthProvider` or equivalent, `ProtectedRoute`.
- **Services:** centralized authentication, lists, and tasks API modules.

## 12. Frontend architecture

Use React components for presentation and page composition; React Router for screen navigation; a session provider or equivalent for shared authentication state; and dedicated service modules for backend requests. Keep validation and formatting helpers in utilities. Avoid adding state-management libraries until application needs justify them.

## 13. Recommended folder structure

```text
src/
  app/
    App.jsx
    router.jsx
  assets/
  components/
    common/
    navigation/
    lists/
    tasks/
  context/
    AuthContext.jsx
  hooks/
  layouts/
  pages/
    LoginPage.jsx
    RegisterPage.jsx
    DashboardPage.jsx
    ListDetailsPage.jsx
  services/
    apiClient.js
    authService.js
    listService.js
    taskService.js
  styles/
  utils/
  main.jsx
```

## 14. API integration requirements

Treat the proposed endpoints as provisional:

| Area | Method | Proposed endpoint |
| --- | --- | --- |
| Registration | POST | `/api/auth/register` |
| Login | POST | `/api/auth/login` |
| Logout | POST | `/api/auth/logout` |
| Current user | GET | `/api/auth/me` |
| List collection | GET | `/api/lists` |
| Create list | POST | `/api/lists` |
| Update list | PATCH | `/api/lists/:id` |
| Delete list | DELETE | `/api/lists/:id` |
| List tasks | GET | `/api/lists/:id/tasks` |
| Create task | POST | `/api/lists/:id/tasks` |
| Update task | PATCH | `/api/tasks/:id` |
| Delete task | DELETE | `/api/tasks/:id` |

Centralize the base URL using an environment variable, such as `VITE_API_BASE_URL`. Use one API client for JSON headers, credentials policy, and consistent error handling. Confirm request bodies, response schemas, status codes, pagination, and error formats with backend developers before implementation.

## 15. Authentication and session integration

The frontend must use the session architecture agreed with the backend. If sessions use cookies, send requests with `credentials: "include"` and coordinate CSRF protection and CORS settings. Verify the current user through `/api/auth/me` on app startup or session restoration. Protect routes based on verified session state. Do not store sensitive credentials or session tokens in `localStorage`.

## 16. Frontend security considerations

- Treat frontend validation as a usability aid, not a security boundary.
- Rely on backend authorization to enforce user ownership.
- Never expose secrets in frontend source or environment variables shipped to the browser.
- Avoid logging passwords, tokens, or sensitive responses.
- Confirm cookie flags, CSRF handling, CORS origins, and logout behavior with the backend team.

## 17. Error handling requirements

Provide distinct states for initial loading, empty data, request failure, and successful mutations. Show actionable messages without leaking server internals. Preserve user input after recoverable failures where practical. Handle session expiry by returning the user to login and, if agreed, preserving the intended destination.

## 18. Accessibility requirements

- Label every input programmatically.
- Support full keyboard navigation and visible focus indicators.
- Use semantic headings, buttons, forms, and links.
- Announce validation and asynchronous feedback to assistive technologies.
- Ensure sufficient contrast and do not use color as the only status indicator.
- Manage focus when dialogs open and close; support Escape where appropriate.

## 19. Testing strategy

Before release, cover form validation, authentication state and route protection, list and task interactions, loading/error/empty states, responsive layouts, and keyboard accessibility. Use component or integration tests for behavior and manual checks at representative screen sizes. Agree on test tools after the project setup and team conventions are known.

## 20. Acceptance criteria

- A user can register and log in through the agreed API.
- Session restoration and logout follow the backend's confirmed design.
- Unauthenticated users cannot access authenticated screens through the UI.
- Users can perform every required list and task operation.
- List/task counts update after successful changes.
- Failures, loading, and empty data have clear UI states.
- Layouts work on mobile, tablet, and desktop without unnecessary horizontal scrolling.
- Forms, controls, and dialogs are keyboard accessible and labeled.
- No secrets or sensitive session credentials are stored insecurely in browser storage.

## 21. Development phases

1. Confirm backend contracts, session model, and design decisions.
2. Establish the frontend project and shared styles.
3. Implement routing, authentication screens, and session handling.
4. Build dashboard and list management.
5. Build list details and task management.
6. Integrate API error, loading, and empty states.
7. Check accessibility, responsive behavior, and acceptance criteria.
8. Prepare deployment configuration and documentation.

## 22. Deployment preparation

Document the required frontend environment variables and configure the production API origin through deployment settings. Coordinate production CORS and cookie settings with the backend team. Ensure development-only configuration is not required in production and that the hosting setup supports client-side route fallback.

## 23. Documentation requirements

Document setup and run commands, environment variables, route behavior, API contract assumptions, authentication/session expectations, and known backend dependencies. Update the API and architecture notes when the backend team confirms the contract.

## Decisions requiring backend agreement

- Request and response schemas, validation rules, and error formats.
- Cookie-based session versus another session architecture; CSRF and CORS requirements.
- Registration's post-success flow and logout behavior.
- Whether deleting a list also deletes its tasks.
- Whether list/task endpoints need pagination or filtering.

## Recommended implementation sequence

Confirm the API and session decisions first, then set up the frontend, implement authentication and protected routing, build the dashboard and list flows, add task management, and finish with responsive and accessibility checks.

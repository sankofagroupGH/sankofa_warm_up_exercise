# Daymark UI/UX Design Specification

**Document status:** Draft for design and team review  
**Product:** Daymark personal to-do list web application  
**Related requirements:** [`FRONTEND_PRD.md`](./FRONTEND_PRD.md)  
**Scope:** Frontend experience and visual system only; this document does not define backend implementation.

## 1. Product experience

Daymark should feel calm, direct, and dependable. The interface should help a person answer three questions quickly: what needs attention, which list contains it, and what action can be taken now. Keep the default view focused on active work; make completed work available without giving it the same visual weight.

The interface must remain understandable with realistic loading delays, empty accounts, API failures, and long task/list names. All account data and counts are presented as returned by the backend; the frontend does not imply that a local visual state is authoritative until the corresponding operation succeeds.

## 2. Design principles

1. **Clarity before decoration:** use hierarchy, spacing, and labels to explain the interface.
2. **Low-friction actions:** make adding a task and completing it quick; keep destructive actions deliberate.
3. **Consistent behavior:** shared controls look and behave the same across authentication, dashboard, and list details.
4. **Visible system status:** show whether content is loading, saved, empty, or unavailable.
5. **Responsive by default:** prioritize readable content and comfortable controls at every viewport width.
6. **Accessible interaction:** keyboard, screen reader, zoom, and touch users can complete the same core tasks.

## 3. Visual design system

### 3.1 Colour palette

Use CSS variables or the project's existing token convention when implementation begins. Values below are initial design tokens and should be checked for contrast in the chosen type scale and component states.

| Token | Suggested value | Use |
| --- | --- | --- |
| `color-canvas` | `#F7F9F7` | Application page background |
| `color-surface` | `#FFFFFF` | Cards, dialogs, forms |
| `color-surface-muted` | `#F0F4F1` | Hover areas, secondary panels |
| `color-text` | `#17211B` | Main text and headings |
| `color-text-muted` | `#5E6B62` | Supporting text and metadata |
| `color-border` | `#DCE5DE` | Dividers, input and card outlines |
| `color-primary` | `#247A4B` | Primary actions, active navigation, links |
| `color-primary-hover` | `#1D633D` | Primary hover state |
| `color-primary-soft` | `#E8F3EC` | Selected list and success-tinted backgrounds |
| `color-danger` | `#B42318` | Delete actions and destructive errors |
| `color-danger-soft` | `#FEF3F2` | Destructive confirmation emphasis |
| `color-warning` | `#8A5B00` | Non-blocking caution or due-soon information if added later |
| `color-focus` | `#126B3A` | High-visibility focus ring |

Green is reserved for primary action, active selection, and positive feedback. Do not communicate completion, errors, or selection by colour alone; pair colour with text, shape, icon, or semantic state. Destructive controls should be visually clear without making the overall product feel alarming.

### 3.2 Typography

- Use the existing project font if established; otherwise use a legible system sans-serif stack to avoid a font download dependency.
- Body copy: 16 px / 1.5 line height on desktop; do not reduce below 15 px on mobile.
- Page title: 28–32 px / 1.2, semibold.
- Section title: 20–22 px / 1.3, semibold.
- Card title: 16–18 px, semibold.
- Supporting text and metadata: 14 px / 1.4, muted colour.
- Buttons and form labels: 14–16 px, medium weight.
- Use sentence case. Avoid long blocks of uppercase text.
- Text must reflow under browser zoom and increased text size without clipping.

### 3.3 Spacing, shape, and elevation

Use a 4 px base spacing scale: `4, 8, 12, 16, 24, 32, 40, 48, 64`. Most content should use 16–24 px internal spacing. Cards and inputs use 10–14 px corner radii; primary buttons use 10–12 px. Use thin borders for structure and a soft, low-opacity shadow only where elevation clarifies hierarchy, such as dialogs or the floating mobile add action. Avoid shadows as a substitute for spacing or contrast.

Set a readable content max-width around 1200 px for the dashboard and around 680 px for authentication forms. Keep page gutters at 24–32 px on larger screens and 16 px on phones.

### 3.4 Icons and motion

Use the project's existing icon library if present; Lucide is a suitable option if one is selected during implementation. Icons should be consistent in stroke and size, paired with visible text for consequential actions, and hidden from assistive technology when decorative. Do not add dependencies solely to decorate the UI.

Use short transitions (roughly 120–180 ms) for hover, focus, and disclosure changes. Avoid animated page transitions, bouncing, or motion that delays task completion. Respect `prefers-reduced-motion` and provide non-animated equivalents.

## 4. Shared application structure

### 4.1 Public/authentication shell

Authentication pages use a quiet canvas with a compact Daymark wordmark, a focused form surface, and a small cross-link to the other authentication screen. On wide screens, the form may sit beside a simple brand statement or restrained abstract visual; the form remains the dominant element. On phones, remove the secondary panel and use the full available width with comfortable margins.

### 4.2 Authenticated shell

- **Desktop/tablet:** persistent left navigation rail or sidebar, with the primary content to its right. The sidebar includes the wordmark, Dashboard link, a lists section, create-list action, and a bottom account area with user identity and logout.
- **Mobile:** compact top bar with the Daymark mark and account control; navigation is available through a clearly labeled menu or bottom navigation if the route model warrants it. Avoid showing both a full sidebar and a second competing navigation system.
- Main content uses a consistent page header with title, optional description, and one primary action.
- Keep navigation labels visible on desktop. If a collapsible icon-only rail is later introduced, provide accessible names and clear tooltips.

### 4.3 Shared feedback patterns

- **Inline validation:** adjacent to the relevant input, with programmatic association and a concise correction.
- **Page-level error:** a visible alert near the page heading when loading or a whole-screen request fails; include Retry when safe.
- **Toast:** brief confirmation for a completed secondary action, such as a successful rename. Do not use toasts as the only place for a critical error.
- **Loading:** preserve layout dimensions where possible to prevent content jumps. Use skeleton blocks for initial page data and a spinner or progress treatment for a single submitted action.
- **Optimistic changes:** only show as pending if rollback and error feedback are supported. Otherwise wait for the server response and show an in-place pending state.

## 5. Screen specifications

### A. Registration page

**Purpose:** Let a new user create an account with the agreed backend contract.

**Layout and hierarchy:**

1. Daymark wordmark at the top of the content area.
2. Heading: “Create your account” with one short explanatory line.
3. Form fields in a single column.
4. Full-width primary “Create account” button.
5. Existing-account prompt with a Login link.
6. Optional brief privacy/session note only if approved product copy exists.

**Components and fields:** email, password, and password confirmation only if required by the API or product decision; password visibility toggle; inline field errors; submit progress; form-level server error. Add an accessible password requirements hint only when those requirements have been confirmed.

**Visual treatment:** surface card on the light canvas, dark heading, muted supporting copy, green primary button, subtle border, and no prominent decorative imagery. Inputs are full width, at least 44 px high, and have clear labels above the control.

**Interactions:** browser-level email keyboard support; password show/hide control with a changing accessible name; invalid fields are identified on submit and focus moves to the first invalid field or an error summary. Submission disables repeat activation and communicates progress. On success, follow the agreed route (dashboard or login); do not assume account verification behavior.

**States:**

- Initial: blank form with labels and any confirmed password guidance.
- Loading: button shows progress and “Creating account…”; fields and button prevent duplicate submission while retaining values.
- Validation/API error: inline field errors when the response identifies a field; otherwise a form alert with a useful generic explanation. Preserve non-sensitive input; never echo a password.
- Success: clear confirmation followed by the agreed next step.
- Empty state: not applicable.

**Mobile:** one-column full-width form, 16 px side gutters, no side panel, inputs and button at least 44 px high, and no fixed elements that cover the submit button when the software keyboard is open.

### B. Login page

**Purpose:** Authenticate a returning user.

**Layout and hierarchy:** match registration so users can recognize the same system. Show wordmark, “Welcome back” heading, concise supporting text, email and password fields, primary “Log in” button, and a registration link. Include a password recovery link only if that flow exists and is agreed.

**Interactions:** validate required fields; allow password visibility toggle; submit via Enter; prevent duplicate requests; communicate authentication failure without disclosing whether an email address exists unless product/security policy explicitly allows it. On success, navigate to the dashboard or original protected destination where supported.

**States:** initial form; pending login; invalid input; incorrect credentials/network error; and success transition. The empty state is not applicable. Do not clear the email after a recoverable error; never preserve or display the password after failure.

**Mobile:** same compact single-column presentation as registration, with the form vertically scrollable and controls reachable when the keyboard is open.

### C. Main dashboard

**Purpose:** Show overall task status and make a user's lists easy to access.

**Desktop layout:** authenticated navigation sidebar approximately 240–264 px wide; content region with a max-width of about 1200 px. The content begins with a greeting and account context. A summary row shows Total, Completed, and Outstanding task cards. Below it, a “Your lists” section has a prominent “New list” action and responsive list cards.

**Tablet layout:** sidebar may collapse to a compact labeled menu if space requires; content cards reflow from three summary columns to two or one, maintaining reading order.

**Mobile layout:** compact top bar and menu; greeting followed by stacked or horizontally compact summary cards that do not require horizontal scrolling; list cards in a single column; “New list” remains visible near the list heading. Do not force a wide sidebar or data table onto the phone.

**Dashboard components:**

- Brand/navigation shell and account control.
- Greeting using an available display name; otherwise a neutral greeting.
- Account identity area, which may be in the navigation menu to avoid duplicating email on the page.
- Three task summary cards: total, completed, outstanding. Counts use tabular numerals if available and have text labels.
- List card grid/stack. Each card shows list name, outstanding task count, optional total count only if supported, and a clear open-list affordance.
- Create-list form/dialog, logout control, loading/error/empty states.

**List card appearance:** surface background, thin border, readable list title, small text such as “3 tasks left,” and subtle hover/focus state. Make the card a coherent navigation target; keep secondary actions such as rename/delete separate so they do not create nested interactive controls.

**Create list:** “New list” opens a small dialog or inline form with a labeled name field, Create and Cancel actions. Submit on Enter, block blank names, trim whitespace according to product rules, show duplicate/server errors, and close only after a successful response. On mobile, use a near-full-width dialog or an inline panel with adequate keyboard space.

**Rename list:** open an inline editor or dialog with the current name selected. Save and Cancel are explicit. Escape cancels only when doing so will not discard an unconfirmed server change. Announce successful rename.

**Delete list:** open a confirmation dialog with the list name and explain the task impact based on the confirmed backend behavior. If cascade deletion is not yet confirmed, the UI copy must not claim what happens to contained tasks. Confirm is destructive and visually distinct; Cancel is the safe default. On success, remove the list and move focus to a predictable nearby control.

**States:**

- Initial loading: skeletons for summary cards and a few list cards; navigation remains stable.
- Dashboard request failure: page alert with Retry; do not show zero counts as if they were real data.
- No lists: welcoming empty-state text and a primary “Create your first list” action. Counts should reflect confirmed API data; do not fabricate data.
- Lists exist but no tasks: summary counts show actual zeroes; list cards show an inviting empty-related count.
- Create/rename/delete pending: disable the affected action and show localized progress; unrelated navigation remains usable where safe.
- Operation error: preserve the form/dialog and entered value; explain the failure and allow retry.

### D. Individual task-list details page

**Purpose:** Let the user focus on one list and manage its tasks.

**Layout:** retain authenticated navigation. At the top of the content area, show breadcrumb/back link to Dashboard or Lists, list title, outstanding count, and a menu or secondary actions for rename and delete. Place the add-task field/form directly below the title area. Below that, show task filters or sections for Outstanding and Completed. If the MVP avoids filters, show outstanding tasks first and a collapsible completed section with its count.

**Task row/card:** completion checkbox or button at the leading edge; task description; optional edit and overflow actions; completed items use a check indicator and muted/struck-through text while remaining readable. On compact widths, keep the completion control visible and place edit/delete in a labeled overflow menu. Do not require hover to reveal essential controls.

**Create task:** single-line input with visible label or accessible name, “Add task” button, Enter submits. Clear the field only after successful creation. On small screens, allow the input to take the row width and put the action below or adjacent if it remains comfortably tappable.

**Edit task:** activate inline editing or a compact dialog. Provide Save and Cancel, focus the text field on open, submit with Enter where safe, and cancel with Escape. Preserve the existing text until save succeeds. Announce successful update.

**Complete/reopen:** use a checkbox-style control with a clear accessible name such as “Mark [task] complete” and the inverse label when completed. A small visual transition is acceptable; do not remove a completed task unexpectedly. If completed items are filtered/collapsed, explain where the item went and keep the action reversible.

**Delete task:** place in a clearly labeled overflow menu or secondary action; show confirmation for destructive removal. Identify the task in the dialog. On confirmation, pending state applies to that task; on success, remove it and move focus to the next task or list heading as appropriate.

**States:**

- Initial loading: task-row skeletons, preserving page title and navigation.
- List/task request failure: inline or page alert with Retry; avoid presenting stale counts as current unless explicitly marked.
- Empty list: message such as “This list is clear” with a prompt to add a task; the add form remains available.
- No outstanding tasks but completed tasks exist: positive completion state and a visible completed section/count.
- All tasks complete: distinguish from a never-used empty list.
- Mutation pending: progress localized to the affected form/task; prevent duplicate submissions.
- Mutation failure: keep the row/form and entered text; provide retryable error feedback.

**Mobile:** one-column layout; list title and actions may wrap; add-task form spans the available width; rows have comfortable vertical padding and touch targets at least 44×44 px; secondary actions use a labeled menu; completed tasks remain discoverable without horizontal scrolling.

## 6. Interaction and control specifications

### Buttons

- **Primary:** one visually dominant action per region, green fill with white text, hover/pressed/focus/disabled/loading states.
- **Secondary:** neutral surface or outline, used for Cancel, Back, and lower-priority actions.
- **Destructive:** danger styling, especially in confirmation dialogs; never style a destructive action as the default primary action outside its confirmation context.
- All buttons have a visible label unless the control is a familiar icon-only affordance with an accessible name and tooltip.
- Minimum touch target: 44×44 CSS px where practical; adjacent icon controls have sufficient separation.

### Inputs

- Persistent visible label; placeholder text is an example, not a label.
- Minimum height 44 px; comfortable internal padding; border, hover, focus, disabled, and error states.
- Focus uses a visible ring with adequate contrast and spacing from the control edge.
- Error text is associated with the input and is not communicated by red colour alone.
- Password fields offer accessible show/hide controls; password manager autocomplete attributes should be set during implementation.

### Navigation and account menu

- Active route is visibly indicated and exposed semantically.
- Every link and menu trigger has a clear focus state and keyboard behavior.
- Account menu shows the user's confirmed account identifier, logout, and any agreed account actions. Do not add unsupported settings links.
- Logout communicates progress if the request takes time and sends the user to the public login screen after success; handle failure without silently claiming logout completed.

### Notifications and inline feedback

- Use `role="status"`/polite announcements for non-urgent success; use an alert for blocking errors.
- Keep feedback visible long enough to read and do not rely on a transient toast for critical details.
- Avoid stacking duplicate notifications for repeated state updates.

## 7. Confirmation dialogs

Use a shared dialog pattern for deleting a list or task.

- Dialog title states the action, e.g. “Delete this list?”
- Body identifies the item and communicates the known consequence. List deletion consequences require backend confirmation.
- Actions: Cancel first in visual and keyboard order where practical; destructive confirmation has an explicit label such as “Delete list.”
- Opening moves focus into the dialog; focus stays within it while modal; Escape closes if no request is in progress; closing returns focus to the invoking control.
- Clicking the backdrop must not be the only way to dismiss and must not accidentally confirm.
- On submit, show progress and prevent duplicate confirmation. On failure, keep the dialog open and show an actionable error.
- On success, close the dialog and place focus on a sensible surviving page element.

## 8. Responsive behavior

Use content-driven breakpoints aligned with the existing repository if it has conventions. Suggested starting ranges: phone below 640 px, tablet 640–1023 px, desktop at 1024 px and above; validate with actual content rather than treating these values as fixed requirements.

| Device class | Layout behavior |
| --- | --- |
| Mobile phones | Single content column; compact header/menu; 16 px gutters; stacked summaries and lists; full-width forms; dialogs fit viewport; no hover-only interactions. |
| Tablets | Sidebar may collapse; content can use two-column cards; preserve readable line lengths and clear page hierarchy. |
| Laptops | Persistent sidebar and centered content; summary cards in one row when space permits; list cards in a flexible grid. |
| Desktop monitors | Limit content width; retain consistent card sizes and line lengths; use added space for breathing room rather than oversized controls. |

Across all sizes:

- No horizontal scrolling at a 320 CSS px viewport, except content that inherently requires two-dimensional layout (none is expected in this MVP).
- Test long names, long email addresses, and task descriptions that wrap to multiple lines.
- Do not truncate task text without a way to read the full value.
- Keep dialogs within viewport height, with internal scrolling if needed.
- Reflow based on available width; do not depend on specific device models.

## 9. Accessibility requirements

- Target WCAG 2.2 AA as the design and implementation goal.
- Maintain sufficient text and non-text contrast; verify actual token combinations.
- Use semantic landmarks, a logical heading structure, and a skip link if persistent navigation precedes page content.
- Provide labels, descriptions, and programmatic error relationships for all forms.
- Ensure every task action is keyboard reachable and has a task-specific accessible name.
- Do not use colour, position, or animation as the sole indicator of task state.
- Support visible focus, keyboard activation, zoom, reflow, reduced motion, and screen reader status announcements.
- Use dialogs with correct modal semantics and focus management.
- Verify that focus remains visible and is not obscured by sticky mobile controls or overlays.

## 10. Reusable React component recommendations

These are design-level recommendations only; no components are created by this specification.

### Foundation

- `Button` with primary, secondary, destructive, and loading variants.
- `TextField`/`PasswordField` with label, hint, error, and disabled states.
- `IconButton` with required accessible name and optional tooltip.
- `PageContainer`, `PageHeader`, and `Card` for consistent layout.

### Application shell and navigation

- `PublicLayout` for registration/login.
- `AppShell` for authenticated pages.
- `PrimaryNavigation` and `MobileNavigation` or a single responsive navigation component.
- `AccountMenu` for identity and logout.

### Dashboard and lists

- `TaskSummaryCard` for a labeled count.
- `ListCard` with title, outstanding count, and navigation affordance.
- `ListForm` for create/rename.
- `ListActionsMenu` for rename/delete.

### Tasks

- `TaskComposer` for adding tasks.
- `TaskItem` for completion, description, and secondary actions.
- `TaskEditor` for editing.
- `TaskSection` for outstanding/completed grouping.

### Feedback and overlays

- `Modal`/`Dialog` with focus management.
- `ConfirmDialog` for destructive actions.
- `InlineAlert`, `ToastRegion`, and `FieldError`.
- `LoadingState`/`Skeleton`, `EmptyState`, and `RetryPanel`.

Shared components should expose small, clear APIs and support semantic HTML. Avoid creating abstractions for one-off decoration before repeated behavior is established.

## 11. Content and microcopy guidance

- Use concise, direct labels: “New list,” “Add task,” “Save,” “Cancel,” “Mark complete.”
- Explain outcomes in plain language: “Couldn’t save this task. Try again.”
- Avoid blame, technical stack traces, and ambiguous errors such as “Something went wrong” without a recovery action.
- Confirmation copy must name the affected item and describe only consequences verified with the backend team.
- Use singular/plural counts correctly and avoid implying completion based only on client-side pending state.

## 12. Design handoff and review checklist

Before implementation begins, review these items with the product and backend team:

- Confirm registration fields, password policy, verification flow, and post-registration destination.
- Confirm session architecture, session expiry behavior, CSRF requirements, and logout outcomes.
- Confirm list deletion behavior for contained tasks.
- Confirm whether API responses provide display name, email, task totals, and completed/outstanding counts or whether counts must be derived from loaded data.
- Confirm task/list name length limits and duplicate-name rules.
- Select final brand mark, typeface policy, exact colour tokens, and icon source based on existing repository conventions.
- Check colour contrast and all component states in design review.
- Review phone, tablet, laptop, and desktop layouts, including long content and keyboard-visible states.

## 13. Scope boundary

This specification describes intended presentation, interaction, and reusable UI patterns. It does not authorize or describe creating React components, changing application code, installing packages, modifying backend files, or restructuring the shared repository. Existing repository conventions take precedence when implementation is later approved.

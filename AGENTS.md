# Financial summaries
- Calculate Budget totals in authenticated, business-scoped database functions independently of paginated ledgers; transaction pages must never determine balances.
- Budget and Till use the same signed Till transaction formula for cash; do not count mirrored Budget cash entries again.
- Cache summaries by business and user, refresh after writes and synchronization, and retain timestamped confirmed balances offline without merging unconfirmed payments.
- Keep delivery receivables separate from available card funds until an explicit payout is recorded; elapsed payout dates do not prove a deposit.
- Hypnos TV integration: per-business API keys live in a server-only table and are used only by the `hypnosTv` server function; the client sees just `has_api_key`, so keys never reach browsers.
- Render the existing tenant-scoped tap ordering editor within Menu's configured-category view; reuse menu invalidation for automatic TV synchronization rather than introducing a second ordering store.
- Performance analysis totals come from the business-scoped `performance_report` database function; KPI math lives in pure helpers with unit tests, never in paginated client fetches.
- Item history uses the authenticated business-scoped `item_sales_report` aggregate; monthly detail is fetched only for the selected item, avoiding lifetime transaction downloads.
- Complete row-based reports use `fetchAllPages` with server-side filters and stable unique ordering; query keys include report scope, and partial requests must never be published as complete totals.
- Persist only successful query data in offline storage; serialized pending Promises cannot be safely hydrated.

# Authentication context
- Keep the auth context in a dependency-only module, separate from the provider and consumer hook, so hot updates do not replace the context identity under mounted routes.

# Menu image access
- Sign shared and public menu images through the `menuImageLinks` server function, checking verified business membership or exact published-menu linkage before signing; direct storage reads stay owner-scoped.

# Framework
- The web app runs on TanStack Start with file routes in `src/routes/`; signed-in screens live under the pathless `_app` layout and back-office under `backoffice`, so guards and shells mount once.
- The root route sets `ssr: false`: screens read device storage and the local session, so only the document shell is server-rendered.
- Navigation imports come from `@/lib/router-compat` (React Router call conventions); do not import `react-router-dom`.
- Push notifications use `/push-sw.js` registered at its own `/push-sw/` scope; `public/sw.js` is a kill-switch for the old app-shell worker and must not be registered from the app.
- Backend logic lives in `src/lib/*.functions.ts` server functions that verify the caller themselves; `src/lib/supabase-auth-attacher.ts` sends the session token with every call. Do not add new edge functions.
- The database reaches the app only through `/api/public/push`, proving itself with the secret in the server-only `internal_secrets` table, which also holds the endpoint address so it can change without code.

# Mobile app
- The iOS/Android app lives in `expo/` and reaches data only through zod-declared operations under `src/routes/api/public/` via the generated `expo/lib/api.gen.ts`; installed builds depend on those schemas, so change them additively.
- Phone kitchen and till rules are pure functions in `src/lib/mobileStation.ts` with unit tests; the till operations reuse the existing till database functions so phone and web share one balance.
- Phone order, payment and table rules are pure functions in `src/lib/mobileOrders.ts` with unit tests; the `/api/public` operations compute prices and permissions on the server and take client-chosen ids so a retried request repeats nothing.
- Phone report rules (sales panel, order history paging) are pure functions in `src/lib/mobileReports.ts`; totals come from the business-scoped database aggregates, and schedule rules shared with the web live in `src/lib/scheduleRules.ts`.
- Phone budget rules (due dates, cycles, month result, transfer legs) are pure functions in `src/lib/mobileBudget.ts` with unit tests; balances come from `budget_summary`, and the cash side of expenses and transfers goes through the till so Budget and Till keep one cash balance. Save phone expenses and fixed-expense due dates together through `mobile_budget_add_expense` so retries cannot leave a paid cycle due. Phone debt payments go through `mobile_budget_pay_debt`, which records each payment by its phone-chosen id so a retry never lowers a debt twice.
- Phone tabs are declared once in `expo/lib/tabs.ts` with a per-session `shown` rule fed by `getSession` (`isAdmin`, `features`, `canUseTill`); the Panel's daily series and room counts are pure functions in `src/lib/mobileDashboard.ts`, bucketed by the business's time zone so a day means the same on every device.

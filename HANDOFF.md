# Wildcats Den — Agent Handoff

> **For any AI agent (Claude, Antigravity, Codex, Cursor, etc.) or developer picking up this repo:**
> Read this file first before making changes, and **update the "Current Status" and "Session Log" sections at the end of every working session** before handing off.
>
> Also read `AGENTS.md` — this project runs **Next.js 16**, which has breaking changes from older Next.js versions. Check `node_modules/next/dist/docs/` before writing framework-specific code.

---

## 1. Current Status Snapshot

- **Last updated:** 2026-12-21
- **Active branch:** `feat/instant-pill-filtering` (off `main`, auto-deployed on Netlify at `https://wildcatsden.netlify.app` upon PR merge)
- **Hosting & Keepalive:** Hosted on **Netlify Free** (`https://wildcatsden.netlify.app`) with a daily GitHub Actions cron (`.github/workflows/keepalive.yml`) pinging `/api/keepalive` so Supabase Free never pauses.
- **Database (Supabase):** Live (`0001_init.sql`, `0002_grants.sql`, `0003_reserved_and_preorders.sql`, `0004_colorways.sql` applied; `0005_stock_batches.sql` ready to apply for Delivered Batches log; **`0006_handoff.sql` must be applied before deploying the Prepared by / Released by feature**). Real `On - Hand` tee counts (124 tees) and 30 unclaimed Google Form orders (2 Ready, 28 To prepare — 3 reserved + 27 pre-orders) are synced live.
- **GCash checkout:** Configured with `0993 186 9164` (`Charleez Danielle Diloy`) and cropped InstaPay/GCash QR at `public/gcash-qr.png` (with Save QR & Copy Number actions).
- **Deferred for later:** Customer email provider (Resend / Gmail SMTP) and real Tote Bag stock counts (tees are synced; totes remain at placeholder 10).

---

## 2. Project Overview & Domain Rules

**Wildcats Den** is the online merch store for the **CIT-U Wildcats** (Cebu Institute of Technology – University).

- **Shopping & Checkout:** Customers browse, select sizes, manage a client-side bag (`localStorage` key `wildcats-den-bag`), and check out as **guests** (no customer accounts/login).
- **Fulfillment & Payment:**
  - Pickup only at **SSG Office, Cebu Institute of Technology – University** (`PICKUP` in `src/lib/format.ts`).
  - Payment via **GCash** (shopper enters reference number + uploads compressed receipt screenshot; staff verifies receipt in `/admin`) or **Cash on pickup**.
- **Pricing (Nov 2026):**
  - Tees: **₱320** (XS, S, M, L), **₱340** (XL, 2XL).
  - Tote Bags: **₱320** (One size).
  - All prices are stored as whole-peso integers in `variants.price`.
- **Order Lifecycle & Stock Rules:**
  - Statuses: `pending` ("Placed") → `ready` ("Ready for pickup", emails customer) → `claimed` ("Claimed"), or `cancelled` ("Cancelled").
  - **Reserved Stock & Advance Pre-order Flow (`0003_reserved_and_preorders.sql`):**
    - Placing an in-stock order reserves stock (`variants.reserved += qty`) without deducting overall shelf `variants.stock`.
    - Available stock shown to shoppers is `max(0, stock - reserved)`.
    - When a size has `0` available stock, shoppers can place an **Advance Pre-order** (`order_items.is_preorder = true`, `variants.preordered += qty`).
    - Confirming payment (`paid_at`) keeps stock in `reserved` (never auto-cancelled).
    - Claiming at the SSG Office (`public.claim_order` RPC) releases `reserved` (or `preordered`) and deducts overall `variants.stock`.
    - Cancelling (`public.cancel_order` RPC or hourly 7-day `pg_cron` `public.auto_cancel_orders`) releases `reserved` / `preordered` without altering `variants.stock`.
- **Staff Roles (`/admin`):**
  - `admin`: Full access (orders, inventory, sales reports, staff account management). Cannot demote or delete themselves.
  - `staff`: Orders, inventory, and sales reports only (cannot manage `/admin/staff`).

---

## 3. Tech Stack & Framework Caveats

| Layer | Choice | Notes / Gotchas |
| --- | --- | --- |
| Framework | **Next.js `16.4.6`** (App Router, Turbopack) | Uses `src/proxy.ts` (NOT `middleware.ts`), typed `LayoutProps<"/">`, async `cookies()`/`params`/`searchParams`, `experimental.serverActions.bodySizeLimit: "4mb"`. Check `node_modules/next/dist/docs/` for Next 16 APIs. |
| UI Runtime | **React `19.3.0`** | Uses React 19 `use()` and Server Actions (`useActionState`). |
| Styling | **Tailwind CSS `4.3.3`** (`@tailwindcss/turbopack`) | Configured via `@theme inline` and `@utility` in `src/app/globals.css`. |
| Components | **shadcn/ui (`base-nova`)** + **Lucide icons** | Built on **`@base-ui/react`** (NOT Radix UI). Keep this in mind when adding/editing components in `src/components/ui/`. |
| Database / Auth / Storage | **Supabase** (`@supabase/ssr`, `@supabase/supabase-js`) | Uses new Supabase key names: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`) and `SUPABASE_SECRET_KEY` (`sb_secret_...`). |
| Email | **Google Apps Script web app** on the SSG Gmail (`scripts/order-email.gs`), called from `src/lib/email.ts` | `EMAIL_SCRIPT_URL` + `EMAIL_SCRIPT_TOKEN` in Netlify. No app password or 2-Step Verification needed. Free Gmail: about 100 recipients a day; past that, emails fail and are logged, orders keep working. |
| Sheet mirror | `/api/sheet-export` + `scripts/sheet-sync.gs` | Google Sheet tabs "Website Orders" / "Website Stock" refresh every minute; edit stock in /admin, not the sheet. |
| Hosting / Cron | **Vercel** (`vercel.json`) | Daily cron (`0 0 * * *`) hits `GET /api/keepalive` so Supabase free-tier does not pause after 7 days of inactivity. Note: Vercel Hobby is non-commercial; plan Pro for launch. |

---

## 4. Architecture & File Map

```text
src/
├── proxy.ts                         # Next.js 16 session refresh proxy for /admin/*
├── app/
│   ├── layout.tsx                   # Root layout (Inter + Montserrat fonts, smooth scroll)
│   ├── globals.css                  # Brand tokens, Tailwind v4 theme, motion utilities
│   ├── api/keepalive/route.ts       # Daily Vercel cron ping to keep Supabase awake
│   ├── (shop)/                      # Public storefront
│   │   ├── layout.tsx               # CartProvider, sticky header, mobile/desktop nav, BagLink, footer
│   │   ├── page.tsx                 # Landing hero + categorized product grid (Tees, Bags)
│   │   ├── actions.ts               # placeOrder server action (validation, receipt upload, RPC, email)
│   │   ├── products/[slug]/         # Product detail + size selector (product-view.tsx)
│   │   ├── bag/page.tsx             # Full bag page
│   │   ├── checkout/page.tsx        # Guest checkout form (GCash/Cash, client-side WebP compression)
│   │   └── orders/[id]/             # Order confirmation/status page + clear-bag helper
│   └── admin/                       # Staff & Admin portal
│       ├── login/                   # Staff sign-in (handles ?error=no-access)
│       ├── actions.ts               # Auth (signIn/signOut/changePassword), orders, products, staff CRUD
│       ├── reports/export/route.ts  # Staff-authenticated CSV export for sales reports
│       └── (panel)/                 # Protected by requireStaff() in layout.tsx AND every page
│           ├── layout.tsx           # Maroon sidebar shell + signed-in officer footer
│           ├── admin-nav.tsx        # Active-route sidebar navigation with icons
│           ├── page.tsx             # Dashboard KPIs + tabbed orders queue with live counts & 7d expiry badges
│           ├── orders/[id]/page.tsx # Order lifecycle timeline, signed GCash receipt, verify/ready/claim/cancel
│           ├── products/            # Inventory summary + list + [id] create/edit form (product-form.tsx)
│           ├── reports/page.tsx     # Auto sales reports, date presets, open unpaid total, CSV export link
│           ├── staff/               # Admin-only staff management (add-staff-form.tsx)
│           └── account/             # Self-service password change so officers replace temporary passwords
├── components/
│   ├── cart.tsx                     # CartProvider + useCart (localStorage persistence)
│   ├── bag-link.tsx                 # Header bag icon + Web Animations API bubble-reveal drawer (<dialog>)
│   ├── product-card.tsx             # Storefront product card
│   ├── logo.tsx                     # Wildcats Den logo (maroon / gold variants)
│   ├── confirm-button.tsx           # Confirmation dialog button for destructive/staff actions
│   ├── setup-needed.tsx             # Shown when Supabase env vars are missing
│   └── ui/                          # shadcn/ui (base-nova) primitives
└── lib/
    ├── supabase/server.ts           # db() (RLS-scoped cookie client), adminDb() (service role), supabaseReady
    ├── auth.ts                      # requireStaff(), requireAdmin() — call in every admin page/action
    ├── catalog.ts                   # getProducts(), getProduct(slug)
    ├── compress.ts                  # Client-side image compression to WebP before upload
    ├── email.ts                     # Resend transactional emails (order placed, ready for pickup)
    ├── format.ts                    # peso(), dateTime() (Asia/Manila), PICKUP, statusLabel, priceRange, sortVariants
    ├── types.ts                     # Shared TS types (Product, Variant, Order, OrderItem, Role)
    └── utils.ts                     # cn() helper

supabase/
├── migrations/0001_init.sql         # Schema, RLS policies, RPCs, pg_cron schedule, storage buckets & policies
├── seed.sql                         # Starter catalog (4 tees, 2 totes, real prices, placeholder stock=10)
└── tests/
    ├── run.sh                       # Spins up ephemeral local Postgres (port 54329) & runs SQL test suite
    ├── stubs.sql                    # Minimal Supabase auth/cron/storage stubs for local Postgres testing
    └── orders.test.sql              # Tests place_order, stock locking, cancel_order, auto_cancel_orders, RLS

public/
├── logo-gold.png, logo-maroon.png
└── products/*.webp                  # Shoot photos bundled statically to save Supabase 1 GB storage quota
```

---

## 5. Security, Storage & Design Conventions

- **Auth, Stealth Gate & RLS:**
  - **Discreet admin gate (`ADMIN_GATE_TOKEN`):** When `ADMIN_GATE_TOKEN` (server-only env var) is set, `src/proxy.ts` rewrites any request to `/admin` or `/admin/*` without a valid `wd_admin_gate` `HttpOnly` cookie to a standard `404` page, and sets `X-Robots-Tag: noindex, nofollow`. Officers unlock their browser once by opening `/admin/login?access=<ADMIN_GATE_TOKEN>`, which sets a 180-day SHA-256-hashed `HttpOnly` cookie and redirects cleanly to `/admin/login` (stripping the query param). Rotating `ADMIN_GATE_TOKEN` invalidates all prior gate cookies.
  - `src/proxy.ts` only handles the stealth gate and refreshes cookies; **every admin page and Server Action must call `requireStaff()` or `requireAdmin()`** (`src/lib/auth.ts`).
  - `place_order`, `cancel_order`, and `auto_cancel_orders` RPCs are `security definer` and **revoked from `public`, `anon`, `authenticated`** — callable only via `adminDb()` (`service_role`).
  - Guests never read/write `orders` directly via RLS; checkout and order lookup go through server code using `adminDb()`.
- **Storage (1 GB free tier):**
  - Shoot photos live in `public/products/`.
  - Admin product uploads (`products` bucket, public, 2 MB limit) and GCash receipts (`receipts` bucket, private, 5 MB limit, viewed via signed URLs) are compressed to WebP in the browser (`src/lib/compress.ts`). Removed product photos are deleted from storage in `saveProduct`.
- **Design System & Motion (`src/app/globals.css`):**
  - Brand colors: `--maroon: #7B2232`, `--maroon-deep: #5A1A22`, `--gold: #FFD35C`, neutral white/off-white surfaces.
  - Fonts: `Inter` (`--font-sans`) and `Montserrat` (`--font-heading` for `h1–h3`).
  - Motion rules: button press `scale: 0.96` (`150ms` `cubic-bezier(0.2, 0, 0, 1)`), entrance utilities (`rise`, `settle`, `pop`, `reveal`, `link-underline`), and strict `@media (prefers-reduced-motion: reduce)` fallbacks (fades only, no movement/scale/blur).

---

## 6. Commands & Verification

```bash
# Development
npm install
npm run dev                      # http://localhost:3000

# Full code verification (run before committing)
npx tsc --noEmit && npx eslint src && npm run build

# Database SQL tests (requires local Postgres, e.g. `brew install postgresql@16`)
supabase/tests/run.sh
```

---

## 7. Completed Work (Git Summary)

- `fcb32ca` — Full MVP: catalog, guest checkout, GCash receipt upload & verification, cash on pickup, admin portal (orders, inventory, sales reports, staff roles), Resend emails, `pg_cron` auto-cancel, Postgres SQL tests.
- `c2d3cad` — Wildcats Den branding/logo across header, footer, admin, and app icons.
- `1b3c008` — Per-size variant pricing (Tees ₱320 XS–L / ₱340 XL+; Totes ₱320).
- `7e3c5b9` / `ba47366` / `4cf3a42` — Motion system, smooth anchor scrolling, reduced-motion accessibility, skip link, focus clearance, photo outlines, UX polish.
- `7614d5c` — Header bag icon opens a `<dialog>` side drawer with a clip-path bubble animation originating from the icon.
- `5169748` — Mobile header navigation shows Shop, Tees, and Bags links alongside the bag button.

---

## 8. Next Up / Launch Checklist

1. **Add Netlify Environment Variables** on `wildcatsden.netlify.app`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SITE_URL=https://wildcatsden.netlify.app`, and a production `ADMIN_GATE_TOKEN`.
2. **Add GCash details (later):** `NEXT_PUBLIC_GCASH_NUMBER`, `NEXT_PUBLIC_GCASH_NAME`, and `public/gcash-qr.png` (`NEXT_PUBLIC_GCASH_QR=/gcash-qr.png`).
3. **Real inventory counts (soon):** Update actual SSG Office stock per colourway/size in `/admin/products` and add fellow officers in `/admin/staff`.
4. **Customer emails (later):** Connect Resend (with verified domain) or swap `src/lib/email.ts` to Gmail SMTP.

---

## 9. Session Log

> Append a new entry at the top of this list at the end of each session.

### 2026-12-24 — store speed on phones
- Customers found taps laggy on iPhone/iPad. Cause: `getProducts()` used the cookie client (`db()`), so `/` and every `/products/[slug]` rendered on each request (about 1-2 s per tap, up to 4 s cold) and could not be prefetched.
- `publicDb()` (cookie-free, RLS still applies) is now used by `src/lib/catalog.ts`. `/` and product pages use `revalidate = 60`, and product pages use `generateStaticParams`. Existing `revalidatePath("/", "layout")` calls after orders and stock edits refresh them right away.
- Measured on the deploy preview with iPhone emulation (4x CPU, slow network): home → product went from 1.4-3.2 s on live to about 60 ms once warm.
- Don't read cookies (or use `db()`) in store pages again, or they go back to rendering on every tap.
- Order emails (checkout, confirm payment, mark ready, release) are sent with `after()` from `next/server`, so the page responds first. Netlify supports `after()` through `waitUntil`. Email failures are still only logged.
- Removed Montserrat weight 300 (unused). Checked on a throttled iPhone: first visit about 2 s LCP on every store page, no long main-thread blocking, and order tracking about as fast as a cached page.

### 2026-12-23 — staff email opens the order on any device
- The staff "Open in admin" button links to `/admin/login?next=/admin/orders/<id>&access=<ADMIN_GATE_TOKEN>` (`staffLink()` in `src/lib/email.ts`). The access code is only ever added to staff emails, never customer ones.
- `/admin/login` takes `next`; `signIn` redirects there, and an already signed-in staff member is sent straight on. `safeAdminPath()` (`src/lib/auth.ts`) only allows `/admin…` paths (no dots, no other sites, not the login page itself).
- Trade-off agreed with the owner: anyone a staff email is forwarded to can reach the sign-in page, but still needs a staff account.

### 2026-12-23 — move an order back a step (admins)
- Migration `0007_order_step_back.sql`: `order_reverts` log table (staff read) and `step_back_order(order, reason, by)` (service role only). One step back: claimed → ready (stock and reservation, or pre-order count, restored; a cash payment is undone), ready → to prepare (clears ready_at and prepared_by), GCash paid → to verify (clears paid_at, so sales drop until confirmed again). Cancelled orders are refused.
- `stepBackOrder` in `src/app/admin/actions.ts` uses `requireAdmin()`. `orders/[id]/step-back-button.tsx` is a confirm dialog with a required reason. The order page lists "Moved back" entries (who, when, why).
- Moving back sends no email; redoing the step sends that step's email again.
- Tested locally against all migrations: each step, stock and reservation restored, cash payment undone, cancelled refused, 4 log rows.
- On 2026-12-23, order 4C575B's payment confirmation was cleared by hand (paid_at was 12:48 UTC) so its payment email could be sent.

### 2026-12-23 — branded order emails
- `src/lib/email.ts` `layout()`: every email (4 customer stages + staff new order) uses one table-and-inline-style layout matching the order page: logo header (`/logo-gold.png` from the site URL), maroon card with title and order ID, status pill, progress steps with times, items or total, an info box and a button.
- Ready-for-pickup tells customers to go to the SSG Office (RTL102) and look for a CNL officer. RTL102 is the SSG Office; the rest of the site still says "SSG Office".
- Checked rendered in Chrome at 640px and 375px for each email, including cash and GCash ready emails.

### 2026-12-23 — visitors on Sales reports
- `src/lib/visitors.ts` reads Cloudflare Web Analytics through the GraphQL API (`rumPageloadEventsAdaptiveGroups`, account scope, last 30 days, cached 10 minutes) with `CF_ACCOUNT_ID` + `CF_ANALYTICS_API_TOKEN` (Account Analytics: Read; secret, server only).
- `reports/visitors-card.tsx` on `/admin/reports`: visits, page views, pages per visit, visits per day, and top referrers, countries, devices and pages. Shows "Not connected yet" without the env vars and Cloudflare's error text if the query fails, so a wrong field name is easy to spot.
- No `siteTag` filter: the account has one site. Add one if more sites are added to the same Cloudflare account.
- Not yet checked against the live Cloudflare API (needs the token); checked with sample data, the error state and the off state at desktop and phone width.

### 2026-12-23 — size chart link fix
- The "Size chart" link was absolutely positioned inside the size `<fieldset>`, and the legend's special layout put it on top of the M button. The visible "Size: …" line is now a normal flex row with the link on the right; the legend is screen-reader only.
- Verified on all 7 tee pages at 1280px and 375px with a size selected: the link never overlaps a size button and sits on the Size line.

### 2026-12-23 — order sorting
- `/admin` Orders: a "Newest first / Oldest first" button beside search sorts every tab by the date placed. Until it's pressed, queues show oldest first and Claimed / Cancelled / All show newest first, as before.

### 2026-12-23 — order emails through Gmail
- `src/lib/email.ts` now posts each email to a Google Apps Script web app on the SSG Gmail (`scripts/order-email.gs`, `EMAIL_SCRIPT_URL` + `EMAIL_SCRIPT_TOKEN` in Netlify) instead of Resend. Chosen over an app password because the shared account has no 2-Step Verification. Budget: ~100 recipients a day; each order uses up to 4 customer emails plus 1 per staff account.
- Customer emails at every stage: order received, GCash payment confirmed (new, from `verifyPayment`), ready for pickup, claimed (new, from `markClaimed`).
- Staff email on every new order: one message to all staff accounts with the items, payment and an admin link (`sendStaffNewOrder`, from `placeOrder`).
- Verification: tsc, eslint, build; sends with no script set, a wrong token, and an unreachable script all only log, and the page carries on.
- Privacy Policy lists Google (Gmail) for order emails instead of Resend.

### 2026-12-23 — payment confirm window and size chart
- `/admin/orders/[id]`: **Confirm GCash payment** opens the same confirm window as Mark ready / Release (`handoff-button.tsx`, new `kind="payment"`, no staff picker) with the items, total and a reminder to match the amount and reference.
- Tee product pages: **Size chart** link next to "Size" (`src/components/size-chart.tsx`). Opens a dialog with a measurement diagram and the official measurements (inches, plus cm), highlighting the size picked. 2XL on the site = XXL on the chart.
- Verification: tsc, eslint; screenshots of the chart (desktop and phone, no sideways scroll), the payment window, and that tote pages show no chart.

### 2026-12-21 — visitor counts
- **Changes:** `src/components/visitor-analytics.tsx` loads Cloudflare Web Analytics (no cookies) on store pages only, never `/admin`. Off until `NEXT_PUBLIC_CF_ANALYTICS_TOKEN` is set in Netlify (needs a redeploy, since it is baked in at build time).
- **Order links stay private:** `/orders/[id]` is a customer's key to their order, so order pages don't load the counter, `spa: false` skips in-site page changes, exit reports from order pages are dropped, and the order page sends only the site origin as referrer. Because of `spa: false`, page views count full page loads, not every click inside the store.
- Privacy Policy now lists Cloudflare and Netlify (it said Vercel).
- **Verification:** tsc, eslint, `next build`; captured the counter's outgoing reports in a browser for five routes in and out of an order page: none contained the order link.

### 2026-12-18 — orders list
- Handoff window left-aligns its text (it inherited the table cell's right alignment) (PR #12).
- `/admin` Orders: clicking anywhere on an order row (desktop) or card (phone) opens it; its buttons, links and the handoff window keep their own behaviour.
- The Google Form was closed; all new orders come through the website.

### 2026-12-18 — Google Sheet live copy
- **Goal:** Option 2 chosen by the user: the website admin is the source of truth and the "42nd WILDCATS ORDER TRACKER" Google Sheet gets a live copy.
- **Changes:** `GET /api/sheet-export` (needs `Authorization: Bearer $SHEET_SYNC_TOKEN`, 404 otherwise) returns all orders (incl. prepared/released by) and per-size stock as sheet rows. `scripts/sheet-sync.gs` (paste into the sheet's Apps Script) pulls it every minute into two tabs, "Website Orders" and "Website Stock", overwriting only those tabs.
- **Setup:** set `SHEET_SYNC_TOKEN` (long random value) in Netlify; in Apps Script set Script Properties `SITE_URL` + `SHEET_SYNC_TOKEN`, run `setup` once.
- **Verification:** tsc, eslint; local feed returned 404 without the token and 30 orders / 44 stock rows with it.

### 2026-12-18
- **Goal:** Record who prepared and released each order, let admins add helper names without accounts, add a customer "Check status" lookup, and make the post-checkout screen say "Order complete" with the order ID.
- **Changes:**
  - `0006_handoff.sql`: `orders.prepared_by` / `orders.released_by` (text) and a `handlers` table (names without logins; staff read, admins manage).
  - `src/app/admin/(panel)/handoff-button.tsx`: replaces the browser `confirm()` on **Mark ready** and **Release & claim** (Orders list and order page) with a confirm dialog showing the items, total and a required **Prepared by** / **Released by** dropdown (staff names + handlers, pre-selected to the signed-in officer). `markReady` saves `prepared_by`; `markClaimed` saves `released_by` after `claim_order`. Order timeline shows both names.
  - `/admin/staff`: "Names without an account" section (`addHandler` / `removeHandler`, admin only).
  - Storefront: header **Check status** link (shows "Status" on phones, "Shop" hidden on phones to fit) → `/status` page; `findOrder` looks up the 6-character code and opens `/orders/[id]`.
  - Order page body moved to `orders/[id]/order-view.tsx`; after checkout it shows an **ORDER COMPLETE** banner with a large order ID.
- **Verification:** `npx tsc --noEmit`, `npx eslint src`, `next build`; all migrations 0001–0006 applied cleanly to a scratch Postgres; screenshots of the confirm dialog, order-complete screen (made-up data), phone header (no sideways scroll) and `/status` with an unknown code.
- **Next steps:** Apply `0006_handoff.sql` in Supabase, then merge. Then option 2: live copy of orders and stock into the Google Sheet tracker (website admin stays the source of truth).

### 2026-12-02 — Antigravity
- **Goal:** Configure live GCash checkout details/QR and expand admin order search for high-volume order lookup.
- **Changes:**
  - Cropped InstaPay/GCash QR cleanly to `public/gcash-qr.png` (`640×640`), configured `0993 186 9164` (`Charleez Danielle Diloy`), and added **Save QR** + **Copy** buttons to `src/app/(shop)/checkout/page.tsx`.
  - Expanded `/admin` order search (`src/app/admin/(panel)/page.tsx`) to match `gcash_ref` and `student_id` in addition to `code`, `name`, `email`, and `phone`, defaulting searches across all order tabs.
  - Synced live Supabase tee inventory to the real `On - Hand` sheet counts (124 tees) and backfilled all 30 unclaimed orders from `Form Responses 1` (2 ready, 28 to prepare; 3 reserved + 27 advance pre-orders; paid timestamps preserved so 7-day auto-cancel ignores them) + added Google Drive receipt link support on `/admin/orders/[id]`.
  - Added bulk stock delivery feature: `0005_stock_batches.sql` (`stock_batches`, `stock_batch_items`, `record_stock_batch` RPC), animated **Log delivered batch** popup (`delivered-batch-modal.tsx` mirroring the `Delivered Batches` tab fields + per-size matrix with pre-order hints), and Delivered Batches history bento on `/admin/products`.
  - Added ordered shirt/colour/size display + 1-click inline action buttons (`Mark ready`, `Release & claim`, `Review receipt →`) directly on the `/admin` Orders table and mobile cards, plus full colour names on every Reserved & Advance Pre-orders bento chip (PR #6).
  - Refactored the `/admin` **Reserved & Advance Pre-orders** bento (`src/app/admin/(panel)/reserved-preorders-bento.tsx`) from a flat wall of pills into a smooth 3-level collapsible dropdown hierarchy (`Category → Design → Colourway → Sizes`) with `Swatch` indicators, per-level totals, and an `Expand all / Collapse all` toggle (PR #7).
  - Eliminated 1–2s admin pill click latency across the entire admin panel: moved `/admin` Order tab pills + live search + KPI quick-jumps into instant client-side `OrdersWorkbench` (2 queries instead of 3), moved `/admin/reports` date preset pills (`Today` / `Last 7 days` / `This month` / `All time`) & date inputs into instant client-side `ReportsWorkbench`, and added React `useOptimistic` 0ms feedback on `/admin/products` `-`/`+` `StockControls`.
- **Verification:** Verified desktop (`1280×800`) and mobile (`390×844`) checkout screenshots in browser; ran `npx tsc --noEmit` and `npx eslint src`; pushed feature branch for PR.
- **Next steps:** Update real SSG inventory counts in `/admin/products` and log any backtracked unfulfilled orders before public announcement.

### 2026-12-01 — Antigravity
- **Goal:** Prepare for Netlify Free launch (`wildcatsden.netlify.app`), clean up duplicate assets, add daily Supabase keepalive cron, and push combined work cleanly to `main`.
- **Changes:**
  - Removed unused duplicate `public/products/designs/` directory.
  - Added `.github/workflows/keepalive.yml` to ping `https://wildcatsden.netlify.app/api/keepalive` daily.
  - Aligned local branch cleanly onto `origin/main` and pushed the full combined build to `origin/main`.
- **Verification:** `npx tsc --noEmit`, `npx eslint src`, and `npm run build` all passed cleanly.
- **Next steps:** Add Supabase & `ADMIN_GATE_TOKEN` env vars in Netlify Site Configuration and trigger a deploy; add GCash details, real stock counts, and officer accounts before public drop.

### 2026-11-30 — Antigravity
- **Goal:** Connect local environment to Supabase, clean up the temporary demo catalog fallback, and upgrade the `/admin` dashboard to cover all officer workflows end-to-end.
- **Changes:**
  - Created gitignored `.env.local` with Supabase URL and publishable/secret keys; reverted temporary local demo edits in `src/app/(shop)/page.tsx` and `src/lib/catalog.ts`.
  - Upgraded `/admin` with a 4-card KPI overview (needs attention, ready for pickup, today's sales, low-stock sizes), live tab counts, and 7-day auto-cancel countdown badges.
  - Added full order lifecycle progress timeline (`Placed` → `Paid` → `Ready` → `Claimed`) and 7-day expiry policy display on `/admin/orders/[id]`.
  - Added active sidebar nav (`admin-nav.tsx`), self-service officer password change (`/admin/account` + `changePassword` action), and `/admin/login?error=no-access` feedback.
  - Upgraded `/admin/reports` with quick date presets, open unpaid order totals, and staff-authenticated CSV export (`/admin/reports/export`).
  - Added inventory summary cards on `/admin/products` and explicit `requireStaff()` guards on all admin pages.
  - Added discreet 404 stealth gate on `/admin/*` (`src/proxy.ts`, `src/lib/admin-gate.ts`, `ADMIN_GATE_TOKEN` env var) + `noindex, nofollow` headers/metadata on login and panel routes.
  - Added `0002_grants.sql` (applied live) + `0003_reserved_and_preorders.sql` (reserved stock bento flow: reserve on order, deduct on `claim_order`, release on cancel, plus 0-stock advance pre-orders and `adjust_stock` RPC).
  - Overhauled admin + storefront UI with rounded corners (`--radius: 0.75rem`, `rounded-2xl` bento cards), added `React.cache()` auth deduplication + `loading.tsx` skeleton + prefetched sidebar nav + 3-query `/admin` fetch to eliminate navigation lag, added Reserved & Pre-orders Bento, inline `-`/`+` stock controls, and product removal.
  - Updated storefront product cards, product detail, bag, and checkout with per-size live stock counts, "Limited stocks left — grab now!" alerts, and 0-stock advance pre-order reservations.
  - Added smooth route-change animations (`admin/(panel)/template.tsx`, `(shop)/template.tsx`) and tactile hover lift/icon micro-interactions (`card-hover`, staggered `rise`).
  - Downloaded & optimized all 6 merch design files (`public/products/designs/*.webp`) from Google Drive + uploaded tote designs, wired them as crisp thumbnails in `/admin/products`, added them to `seed.sql`, and updated all 6 live products in Supabase.
  - Restored the `origin/main` (`63323ce` redesign PR #3) varsity editorial storefront, `Anton` display font, 9 colourways (`design`, `color`, `swatch`, `Swatch` circles), legal pages (`/terms`, `/privacy`, `/returns`), and checkout privacy consent — merged cleanly with live stock counts, low-stock alerts, and 0-stock advance pre-orders (`0004_colorways.sql`).
  - Added interactive daily Sales Trend line graph (`Revenue (₱)` / `Orders` toggle + hover readout) to `/admin/reports` (`sales-chart.tsx`).
  - Eliminated ~1.5s page-change latency by switching `src/proxy.ts` and `src/lib/auth.ts` from blocking `getUser()` network roundtrips to local JWT verification (`getClaims()`) with a 60s invalidated profile cache, optimistic active nav state, and `(shop)/loading.tsx`.
  - Grouped `/admin/products` into one Bento card per design (`design-bento-card.tsx`) with instant colourway switcher pills + aligned 6-column size stock steppers inside each card, and made storefront product cards & product pages update stock availability instantaneously per selected colourway.
  - Optimized `/admin` for mobile phones: compact sticky top header with inline role/sign-out, tappable mobile Order & Staff cards (no horizontal table scrolling), larger `32px` mobile `-`/`+` stock tap targets, full-width order action buttons, side-by-side mobile date filters, and tap/touch support on the Sales Trend line graph.
- **Verification:** `npx tsc --noEmit`, `npx eslint src`, and `npm run build` verified.
- **Next steps:** Test live `/admin` login and end-to-end order flow against Supabase; add GCash details, Resend API key, and real inventory counts before deployment.

### 2026-11-29 — Antigravity
- **Goal:** Establish a cross-agent handoff document (`HANDOFF.md`) so any agent (Claude, Antigravity, etc.) can seamlessly pick up and continue work.
- **Changes:** Created `HANDOFF.md` capturing repository state, architecture, domain rules, Next.js 16 / shadcn (`base-nova`) / Supabase conventions, uncommitted local demo edits, and launch checklist. Added startup/handoff pointers in `CLAUDE.md` and `AGENTS.md` (below the Next.js managed block).
- **Verification:** Read-only inspection of repo files, schema, server actions, and git history; no code files modified.
- **Next steps:** Confirm with user what feature/setup work to tackle next (e.g., Supabase setup, UI refinements, or new features).

# AstroTalk-style Admin Panel — PRD

## Original Problem Statement
An admin panel for two mobile apps (User App + Guruji App), similar to AstroTalk, with 10 sections:
1. Dashboard  2. Users  3. Gurujis  4. Schedule  5. E-commerce (Shop)  6. Consultation Reports
7. Payments & Payouts  8. Content & Notifications  9. Support & Help  10. Settings

**Preferred language**: English. Interface should also switch languages via a selector (EN / HI / BN / TA).

## Tech Stack
- Frontend: React 19, Tailwind + Shadcn UI, Axios, dayjs/date-fns, xlsx, recharts, phosphor-icons
- Backend: FastAPI, Motor (async MongoDB), Pydantic
- DB: MongoDB (single-tenant, no auth guard yet)
- All data seeded on startup for a live-app feel.

## What has been implemented (as of 2026-02)

### Dashboard
- KPIs (users, gurujis, consultations, earnings, complaints) with delta % vs previous window
- Date preset filter (Today / 7d / 30d / 90d / All-time / custom range)
- Recent consultations table + Top gurujis + Topic split

### Users
- All Users tab (search by name/phone, date range, CSV/XLSX export, profile drawer)
- Kundlis tab (Kundli / Matching filter, more-info dialog, CSV/XLSX export)
- Activity & Consultation tab
- Rich UserProfileSheet: Kundlis, Consultations, Orders, Wallet

### Gurujis
- New Registration tab (approve / reject flow, doc gating)
- Activity tab (per-guruji filters)
- All Gurujis tab (search, ratings, earnings, CSV/XLSX export)
- Blacklisted tab (undo)
- Rich GurujiProfileSheet with docs, reviews, wallet, bank details

### Schedule
- Custom date range, type/status filters, sort by date/user/guruji, pagination
- More-info dialog, CSV/XLSX export

### Shop (NEW)
- **Products tab**: category filter, date filter, search-by-name, pagination, add/edit product (images, name, price, sizes, description, category, active toggle), delete with confirm
- **Categories manager** (inside Products): list w/ product counts, create, delete (blocked if products still assigned)
- **Orders tab**: search by customer/phone/order id/product, filters (customer kind, payment, delivery), date range, More Info dialog with full tracking history timeline, CSV/XLSX export
- **Coupon Codes tab**: full CRUD (code, %/fixed, min order, max discount, dates, usage limit, active), activate/deactivate switch, CSV/XLSX export

### Consultation Reports
- Placeholder (backend `/api/consultations` is live). Full report UI = future task.

### Payments & Payouts
- Kundli Payments (search, filters, CSV/XLSX)
- Consultation Payments (with commission split, editable commission %)
- Payouts / Payable to Guruji (Mark Paid + audit, undo, CSV/XLSX)

### Content & Notifications (was Content & Language — Language moved to Settings)
- Banners (User + Guruji apps): create, reorder, toggle, delete
- Notifications (Users + Gurujis): send + history, CSV/XLSX export
- Language tab removed from Content (now in Settings).

### Support & Help (NEW — was Support & Notifications, Notifications moved to Content)
- **User Support** and **Guruji Support** kept fully separate.
- Ticket list: sender name, phone, description, date/time, status, Reply + Close Chat
- Chat dialog: full history, admin reply (auto-marks ticket In Progress), date/time on every message
- Status flow: Open → In Progress → Closed (with audit fields)
- Filters: search (name/phone/ID), status, date range, pagination
- CSV/XLSX export

### Settings (NEW)
- **Language selector**: switches sidebar/header/page titles instantly (EN / HI / BN / TA). Persisted to localStorage.
- **Earnings Calculator**: Total, GST%, Commission%, Extra Charges → Net Earnings with per-component breakdown.

### Cross-cutting
- Universal `ExportButtons` (XLSX + CSV), always exports the currently-filtered rows.
- Pagination on Schedule, Shop products, Shop orders, Support tickets.
- Data-testid attributes on all interactive elements for testing.
- Custom lightweight i18n framework in `/app/frontend/src/lib/i18n.js` (dictionary-based, easy to extend).

## Data Model additions
- `support_tickets`: `{id, ticket_id, audience, sender_id/name/phone/photo, description, status, created_at, last_message_at, closed_at?}`
- `ticket_messages`: `{id, ticket_id, author (sender|admin), author_name, text, at}`
- `shop_products`: `{id, product_id, name, images[], price, sizes[], description, category, active, created_at}`
- `product_categories`: `{id, name, description, created_at}`
- `shop_orders`: `{id, order_id, customer_kind (user|guruji), customer_id/name/phone, product_id/name/image, quantity, unit_price, total_amount, size, payment_status, delivery_status, delivery_address, ordered_at, tracking_history[]}`
- `coupons`: `{id, code, discount_type (percent|fixed), discount_value, min_order_amount?, max_discount?, start_date, expiry_date, usage_limit?, used_count, active, created_at}`

## Key API endpoints added
- `GET /api/support/tickets?audience=user|guruji&search&status&start_date&end_date&page&page_size`
- `GET /api/support/tickets/{id}` → returns `{ticket, messages[]}`
- `POST /api/support/tickets/{id}/reply` → admin message
- `PATCH /api/support/tickets/{id}/status` → change to Open/In Progress/Closed
- `GET /api/shop/categories`, `POST`, `DELETE /{id}`
- `GET /api/shop/products`, `POST`, `PATCH /{id}`, `DELETE /{id}`
- `GET /api/shop/orders` + `GET /api/shop/orders/{id}`
- `GET /api/shop/coupons`, `POST`, `PATCH /{id}`, `DELETE /{id}`

## Prioritised Backlog
### P0
- Consultation Reports full UI (`/api/consultations` already returns data)
- Localise more strings (currently sidebar + page titles + Support/Shop shells switch; tables/labels still English)
- Search bar in global top nav (currently a placeholder)

### P1
- Auth guard around admin panel (JWT or Emergent Google Auth)
- Split `server.py` into `routes/*.py` modules — file now ~1900 lines
- File-upload for product images (currently URL-based)

### P2
- Delivery status editor on Orders (currently read-only mock)
- SSE/WebSocket push for new support tickets
- Bulk actions (bulk close support tickets, bulk deactivate coupons, etc.)

## Notes
- All new data is seeded on startup — 12+17 support tickets, 9 products, 6 categories, 60 orders, 5 coupons.
- Auth is not yet wired (per original spec). Test credentials file is intentionally empty.
- Frontend uses `xlsx` (SheetJS) fully client-side for exports.

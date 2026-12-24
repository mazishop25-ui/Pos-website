# Mazi Shop POS — full-stack starter

Internal company-operated POS and inventory-control system. This is not a public product-listing site and not a retailer self-signup product.

## Architecture
- `apps/web`: React + TypeScript + Vite internal operations UI.
- `apps/api`: Express + TypeScript REST API.
- `prisma/schema.prisma`: PostgreSQL schema for users, stores, Admin Panel product mappings, individual inventory units, scan events and sales.
- `imports/item-list-template.csv`: 248 product rows exported from the supplied ItemList.xlsx. Treat this as an import reference only; the Admin Panel remains the catalogue source of truth.

## Important barcode design constraint
A normal retail/manufacturer barcode identifies a product/variant, not one physical packet. Ten identical packets usually have the same barcode. Therefore the first receive scan resolves the product and the POS creates a unique internal `unitCode` for each physical unit. Print/apply that unit code as a QR/barcode label. Later SELL/AUDIT scans must read the internal unit label to identify the exact packet. Re-scanning the original manufacturer barcode cannot reliably identify which packet left the shelf.

The API deliberately uses explicit `RECEIVE`, `SELL`, and `AUDIT` modes. Do not implement scan-as-toggle: repeated reads, scanner retries, or a second scan of an already sold unit must never deduct stock twice.

## Local setup
Requirements: Node.js 20+, PostgreSQL 15+.

1. Copy `.env.example` to `.env` and set `DATABASE_URL` and a long random `JWT_SECRET`.
2. Install dependencies: `npm install`.
3. Generate Prisma client: `npm run db:generate`.
4. Create database tables: `npm run db:migrate` (Prisma will ask for a migration name).
5. Start both apps: `npm run dev`.
6. Web: `http://localhost:5173`; API health: `http://localhost:4000/api/health`.

## Admin user bootstrap
Create the first company admin securely using a private one-off seed script or a controlled database operation. Do not add a public registration endpoint. The schema role is `COMPANY_ADMIN`; regular company users can be `COMPANY_OPERATOR`. Passwords must be bcrypt hashes. Do not commit credentials.

## Admin Panel integration — pending real API contract
The Store lookup route is an adapter placeholder. Configure `ADMIN_API_BASE_URL` and `ADMIN_API_TOKEN` only on the backend after the Mazi Shop Admin Panel API endpoint, authentication scheme, response fields, rate limits and webhook/event support are confirmed. Do not guess endpoints or expose secrets in the browser. Product catalogue import/upsert and stock-sync outbox/webhooks must be implemented against the actual Admin Panel contract before production use.

## Store App POS Connector — pending contract
The intended flow is company verifies a Store ID against Admin Panel, then creates a short-lived one-time provisioning code. The Store App POS Connector exchanges that code to bind the store. Current `provision-code` and `connect` endpoints are starter flows; production must bind the code to the intended store, user/device, signed request and revocation policy, and use a dedicated store-app service identity rather than relying on a company user's session.

## Scanner compatibility
- USB/Bluetooth scanners that behave as a keyboard (keyboard-wedge/HID) can type into the focused scan field and send Enter.
- A phone scanner app may work only if it can send scanned text to the browser through a supported keyboard/HID, local network bridge, or documented API. Installing a scanner app alone does not automatically connect it to a website.
- Camera scanning can be added using browser camera permissions and a barcode library. Wi-Fi scanners require the device's documented network/API protocol.

## Production blockers (must complete before live store data)
1. Implement actual Admin Panel API adapter, product sync and inventory event/webhook delivery with retries and idempotency.
2. Implement store-app connector authentication and strict one-time provisioning.
3. Add product catalogue sync endpoint/import validation and reconcile existing Admin Panel product IDs.
4. Add atomic sale checkout, returns/cancellations, payment reconciliation, unit-label printing and stock adjustment approvals.
5. Add audit-log retention, backups, monitoring, rate limiting, CSRF strategy if cookie auth is used, secret management and security review.
6. Deploy API and PostgreSQL to managed hosting; GitHub Pages can host only the static frontend and cannot run this backend/database.

This repository is a functional development foundation, not a production-ready deployment. Do not use it to alter live inventory until the above integrations and tests are completed.

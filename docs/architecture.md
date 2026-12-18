# Architecture

Naptime now runs as a private web application. Express serves the compiled React CRM under /admin and redirects / to /admin/orders. In development Vite serves /admin on port 3017 and proxies /api to Express on 4017. One API image contains both services' production code. No public website service is needed. The prior Next.js source, legacy routes and image checks are retained for separate regression coverage. The optional storefront API and publication worker are inert by default. The old combined test harness explicitly enables them with STOREFRONT_ENABLED=true, SITE_INTERNAL_URL and REVALIDATION_SECRET.

## Access and storage

Better Auth owns passkeys and sessions. The access module enforces one-time registration grants and role checks. Every order, contact, preview, download and file change requires an active account. Invitations go through the administrator, with no outbound email. Authenticated responses use no-store. Production enforces HTTPS.

PostgreSQL stores structured data through Prisma. The API validates the shared Zod contracts. MinIO provides local S3-compatible storage and the personal workspace is connected to a private Cloudflare R2 bucket. Originals and re-encoded, metadata-free WebP previews have separate keys. No public delivery domain is needed. The browser fetches previews through the authenticated API. Downloads use short-lived signed links. A multi-photo selection is uploaded sequentially with the order version returned by each successful upload. A failed file stops the batch and preserves prior successes. Only loopback development storage may auto-create a bucket.

## Orders

The list returns compact summaries, with balances calculated in AUD cents, activity counts and a preview identifier. It omits private note text, storage keys, addresses and payment history. The web client searches, sorts, filters and paginates these summaries. Days are evaluated in Brisbane time. Next 7 days includes today and the following six dates. Outstanding adds positive balances except enquiries and cancelled orders. Closed orders stay in the book.

An order retains its own item descriptions, quantities and agreed prices. A separate reusable customer record stores the contact details. The existing editable internal note stays at the top of the order. New notes append to the existing activity history with the author and timestamp. Order mutations lock the row and check the version. Payment corrections append inverse entries. A draft requires approval before production. For work with no draft, the maker can explicitly record that a proof is unnecessary. A new draft clears approval and moves work that had reached printing or handover back for approval.


## Order workflow

Enquiry is a pre-production order status. The CRM has no separate enquiry inbox. A confirmed order progresses from Design to Approved to Printed, then Shipped / Picked Up. Migration 202612180001 adds a per-item requiresVinyl flag defaulting to false. Migration 202612180003 records vinylCut independently and backfills completed cuts. An approved vinyl order can be cut or printed first. Cut-only orders stay in Approved with vinylCut set, so they are excluded from made counts and ready-to-hand-over reports. Printed represents printing alone. The existing Vinyl cut stage means both jobs are complete. Design changes clear both jobs. Non-vinyl orders still need only printing before handover. The server checks progress under the order lock and records the shipping or pickup date when the last step is completed. Older stage names are mapped on read, preserving history. The same rule drives customer history and order summaries.

Approved photo uploads store private originals and previews, then commit the assets, selection and history in a single version-checked transaction. Uncommitted objects are cleaned up on error. The existing approvedAssetId and additionalApprovedAssetIds identify the current set. Editing approval metadata for the same set preserves production progress. Replacing or adding designs resets production and keeps prior files. Subsequent print photos are optional. Details, dates and progress share the Overview. The client renders dates as DD/MM/YYYY in Brisbane time. The API stores date-only values in ISO format.

## Customers and products

The customer profile includes its own orders and the latest 25 order events. The private library groups items via optional productId links. Filing an item alone leaves design approval intact. Product renames and removals check the product version. Removing a product sets removedFromLibraryAt to preserve linked orders, gallery files and historic report totals. Removed products are excluded from the library, new order links and product uploads. A product page aggregates matching quantities, approved drafts, finished photos and earlier images added directly to the product. Order-wide photos in mixed orders are labelled as shared. Item-specific photos appear only in their own product. Private library photos have a separate category excluded from the optional legacy storefront. No storage keys are sent to the client.

## Finances

The authenticated /api/admin/finances endpoint reads signed payment entries from the order ledger and supply purchases from SupplyOrder. The finance page records payments through the existing order payment endpoint. It uses the same balance and corrections as the order. The shared cashSummary function sums AUD cents for the selected payment dates, including both endpoints. Cash profit subtracts paid supply totals from net receipts. All outstanding supply orders appear in the unpaid total regardless of period. Cancelled supplies are excluded from both totals.

Migration 202612180002 stores purchases with a positive total and separate order and payment dates. An advisory transaction lock and unique submission ID protect retries. Edits check a version and supply changes create audit events. No supplier orders, messages or transfers leave the app.

## Reports

The read-only /api/admin/reports endpoint sits behind the existing active-session and no-store middleware. One PostgreSQL repeatable-read transaction projects order dates, customer display names, stages, source, item values and quantities, signed payments and active supply purchases. It excludes contact details, private notes, personalisation, files and storage keys. Order totals and legacy stages use the same functions as the order book. The API converts creation timestamps to Brisbane dates. No new database tables are needed.

Shared reporting functions use inclusive dates and integer cents. Charts include empty intervals. The prior period has the same number of days, with an option to compare the same dates one year earlier. The totals use the current state of records. Cancelled orders and enquiries are excluded from job counts, while their signed cash movements remain in the ledger. The on-time denominator is completed orders with both a handover and due date. The turnaround average excludes handovers before creation.

The client computes comparisons, live outstanding balances and production queues from one snapshot. Links into Finances carry either the selected range or a purchase ID. CSV generation is local and contains interval dates and numeric aggregates only.

## Responsive layout

The private shell centres the workspace at a maximum width of 1260 CSS pixels. The shared page heading groups search or period filters with the primary actions. Container queries rearrange these controls for the available content width, accounting for the sidebar. Reports use the same column boundaries for the chart, breakdown and lower sections. Customer profiles keep contact information and balances above order history and activity, with one reading column on phones. The new and edit order forms share a narrower reading width.

## Production releases

The [release workflow](../.github/workflows/release.yml) promotes a published CRM image to the production tag in GHCR. One application-specific webhook tells Dokploy to pull that image. PostgreSQL and private R2 storage persist across releases. The HTTPS readiness endpoint checks both services before returning the release tag and build commit in response headers. GitHub checks that identity before reporting a successful rollout. See [deployment and recovery](deployment.md).

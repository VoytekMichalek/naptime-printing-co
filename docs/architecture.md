# Architecture

Naptime now runs as a private web application. Express serves the compiled React CRM under /admin and redirects / to /admin/orders. In development Vite serves /admin on port 3017 and proxies /api to Express on 4017. One API image contains both services' production code. No public website service is needed. The prior Next.js source, legacy routes and image checks are retained for separate regression coverage. The optional storefront API and publication worker are inert by default. The old combined test harness explicitly enables them with STOREFRONT_ENABLED=true, SITE_INTERNAL_URL and REVALIDATION_SECRET.

## Home-screen app

Vite packages the web app manifest and icons under /admin/ with the CRM. The installed app has a stable /admin/ identity and scope. It opens /admin/orders in a standalone window, independent of the order or invitation URL used during installation. The mobile menu uses the browser’s install prompt when available and otherwise shows Safari and Chrome instructions. A standalone launch hides the installation action.

The app requires a connection and uses the existing passkey and session checks. Installation adds no service worker, offline data store or request interception. The private API and media retain their existing access controls and cache headers.

## Access and storage

Better Auth owns passkeys and sessions. The access module enforces one-time registration grants and role checks. Every order, contact, preview, download and file change requires an active account. Invitations go through the administrator, with no outbound email. Authenticated responses use no-store. Production enforces HTTPS.

PostgreSQL stores structured data through Prisma. The API validates the shared Zod contracts. MinIO provides local S3-compatible storage and the personal workspace is connected to a private Cloudflare R2 bucket. Originals and re-encoded, metadata-free WebP previews have separate keys. No public delivery domain is needed. The browser fetches previews through the authenticated API. Downloads use short-lived signed links. A multi-photo selection is uploaded sequentially with the order version returned by each successful upload. A failed file stops the batch and preserves prior successes. Only loopback development storage may auto-create a bucket.

## Orders

The order detail, edit and creation screens share one sticky Orders link below the mobile header. It opens Kanban. The mobile Notes shortcut and the return to Completed stay with the order heading. Reversing a handover removes the Completed shortcut. Progress steps, notes and form controls have scroll margins to clear the navigation. The total and Save order button scroll with the form below Internal notes.

The list returns compact summaries, with the handover date, balances calculated in AUD cents, activity counts and a preview identifier. It omits private note text, storage keys, addresses and payment history. The web client shows every item description and quantity in position order. It searches, sorts and filters before pagination. Stage sorting uses the shared production sequence, grouping cut-first approvals between other approvals and printed orders. Days are evaluated in Brisbane time. Next 7 days includes today and the following six dates. Outstanding adds positive balances within the current list except enquiries and cancelled orders.

Orders (/admin/orders) and Completed (/admin/completed) share the authenticated order summaries. The client separates them by the normalised Shipped / Picked Up stage before calculating totals, filtering or paging. Completed shows pickups and shipments by fulfilmentDate, newest first with undated records last. Cancelling an order leaves it in the Orders list. Reversing a handover restores the order to its ready queue. Both pages open the original order record. Customer history, Finances and Reports still cover both lists.

Orders defaults to Kanban. At the 64rem desktop breakpoint, ?view=list opens the sortable table. Narrower layouts always render the board even after a resize or a direct List link. Only desktop offers the view switch and Order list shortcut. Completed remains separate on every device.

Kanban filters the Orders list to active work. Its five stages share one desktop row and wrap on smaller screens. Each row grows to fit its longest column. The page handles all board scrolling, including when a card is dragged near the top or bottom of the viewport. The board has no horizontal navigation or pagination. The move menu retains handover and cancellation. Both actions remove the card from Kanban.

Kanban cards show the customer, all quantities and descriptions, compact Brisbane dates, production progress and the amount. An enquiry shows its estimate. Confirmed jobs show the balance owing, total paid or credit. Order references remain searchable and identify the accessible move controls.

Kanban sorts by due date ascending within each stage, then creation timestamp and numeric order reference. Undated orders follow dated orders, oldest first. This display order ignores saved priorities. Moving to another stage still requires confirmation.

Manual priority (?sort=manual) enables within-stage moves with the grip, keyboard or dragging. Migration 202612180005 adds a nullable Order.boardPosition for shared priority within each stage. Unranked cards follow ranked cards, newest first. Ordinary stage changes clear the position. List sorting is independent.

The shared workStage function derives the work queue from the stored milestone and the vinyl requirements of the whole order. Printed jobs still requiring a cut appear in Awaiting vinyl cutting. Ready combines Printed orders without vinyl and orders at the Vinyl cut milestone. Both use the same priority sequence. stageLabel maps the existing board API value to Ready throughout the interface. Cards show the fulfilment method separately. Production steps and historical events keep their original meaning.

PUT /api/admin/orders/:id/board takes a version, destination stage and optional neighbouring card with before/after placement. A PostgreSQL advisory transaction lock serialises moves. The API locks the moved order, checks its version and resolves the drop against the full destination column, preserving the relative order of filtered cards. It updates positions without changing neighbouring order versions or edit dates. Cross-column moves use the same approval, printing and handover rules as the order detail. Stage changes, positions and history commit together.

An order retains its own item descriptions, quantities and agreed prices. A separate reusable customer record stores the contact details. The Source picker combines the standard choices and the names returned by the private /api/admin/orders/sources endpoint. Saving an order with a new source upserts its normalised key in OrderSource in the same transaction. The first spelling is retained for search and reporting, and the choice survives subsequent order edits. Unnamed sources remain Other.

The Overview shows payments above the internal note and dated notes. New notes append to the activity history with the author and timestamp. Order mutations lock the row and check the version. Payment corrections append inverse entries. A draft requires approval before production. For work with no draft, the maker can explicitly record that a proof is unnecessary. A new draft clears approval and moves work that had reached printing or handover back for approval.

## Order workflow

Enquiry is a pre-production order status. The CRM has no separate enquiry inbox. A confirmed order progresses from Design to Approved to Printed, then Shipped / Picked Up. Migration 202612180001 adds a per-item requiresVinyl flag defaulting to false. Migration 202612180003 records vinylCut independently and backfills completed cuts. An approved vinyl order can be cut or printed first. Cut-only orders stay in Approved with vinylCut set, so they are excluded from made counts and ready-to-hand-over reports. Printed represents printing alone. The existing Vinyl cut stage means both jobs are complete. Design changes clear both jobs. Non-vinyl orders still need only printing before handover. The server checks progress under the order lock and records the shipping or pickup date when the last step is completed. Older stage names are mapped on read, preserving history. The same rule drives customer history and order summaries.

Approved photo uploads store private originals and previews, then commit the assets, selection and history in a single version-checked transaction. Uncommitted objects are cleaned up on error. The existing approvedAssetId and additionalApprovedAssetIds identify the current set. Editing approval metadata for the same set preserves production progress. Replacing or adding designs resets production and keeps prior files. Subsequent print photos are optional. Details, dates and progress share the Overview. The client renders dates as DD/MM/YYYY in Brisbane time. The API stores date-only values in ISO format.

Migration 202612180004 records printing per OrderItem and backfills every line of orders that already passed printing, including legacy stages. PUT /api/admin/orders/:id/items/:itemId/print checks the order version, stage and item ownership. It updates the line, aggregate stage and history together. A partly printed order remains Approved and the last line advances it to Printed or Vinyl cut. Undoing a line preserves cutting. The stage endpoint accepts forward printing only for single-item orders. Changing the design, replacing lines or undoing printing for the entire order clears all line progress.

Migration 202612180006 adds partialQuantity and partialPercent to OrderItem. The print endpoint accepts either the original printed flag or a cumulative printedQuantity with an optional percentage of the next piece. A value of 100 advances the finished count by one. A completed line retains printed=true and both partial fields at zero. A database constraint keeps partial progress below the ordered quantity. The API returns the actual finished count in both cases. Product made counts include whole finished pieces and exclude cancelled orders.

Product.printMinutes stores the optional estimate for one piece. Order summaries, details and reports use the same printWork calculation. It multiplies each linked product’s current estimate by the remaining quantity, discounting partial pieces, in Design and Approved. Missing estimates and unlinked items count as unknown units. Explicit zero is a known time. The client totals hundredths of a minute before rounding up to display minutes. The Orders balance, print time and print breakdown share the active view, stage and due date selection. Text search and payment filters apply afterwards. The production report uses all dates.

## Customers and products

The customer profile includes its own orders and the latest 25 order events. The private library groups items via optional productId links. Filing an item alone leaves design approval intact. Product renames and removals check the product version. Removing a product sets removedFromLibraryAt to preserve linked orders, gallery files and historic report totals. Removed products are excluded from the library, new order links and product uploads. A product page aggregates matching quantities, approved drafts, finished photos and earlier images added directly to the product. Order-wide photos in mixed orders are labelled as shared. Item-specific photos appear only in their own product. Private library photos have a separate category excluded from the optional legacy storefront. No storage keys are sent to the client.

The Products grid and product gallery centre the full WebP preview within 5:4 and square frames respectively. The client preserves the photo’s aspect ratio and keeps its size fixed on hover.

Product.defaultPriceCents and Product.requiresVinyl are editable studio defaults, independent of the optional storefront’s price fields. Migration 202612180004 enables vinyl for the original first-last-day-board product. A new item copies the selected product’s suggestions, including when starting an order from Products. Explicit order values, including zero and false, take priority. Existing lines keep their own values when linked or when a product changes.

## Finances

The authenticated /api/admin/finances endpoint reads signed payment entries from the order ledger and supply purchases from SupplyOrder. Finances and the order Overview share a payment form and use the existing order payment endpoint with its submission ID and version checks. The Payments tab retains the ledger, refunds and corrections. The shared cashSummary function sums AUD cents for the selected payment dates, including both endpoints. Cash profit subtracts paid supplies and actual postage expenses from net receipts. All outstanding supply orders appear in the unpaid total regardless of period. Cancelled supplies are excluded from both totals.

Migration 202612180002 stores purchases with a positive total and separate order and payment dates. An advisory transaction lock and unique submission ID protect retries. Edits check a version and supply changes create audit events. No supplier orders, messages or transfers leave the app.

Migration 202612200001 adds a nullable unique SupplyOrder.postageOrderId. PUT /api/admin/orders/:id/postage-expense locks and version-checks the order. It saves one paid purchase on the chosen date, updates the order version and records the actor in History in the same transaction. Removal cancels that purchase. A correction or re-entry reuses the row. Only postage orders accept a new expense. Previously paid costs remain editable after a switch to pickup. The supply editor excludes linked purchases. Customer totals continue to use Order.postageCents and the payment ledger independently.

## Reports

The read-only /api/admin/reports endpoint sits behind the existing active-session and no-store middleware. One PostgreSQL repeatable-read transaction projects order dates, customer display names, stages, source, item values and quantities, signed payments, active supply purchases and paid postage expenses. It excludes contact details, private notes, personalisation, files and storage keys. Order totals and legacy stages use the same functions as the order book. The API converts creation timestamps to Brisbane dates. No new database tables are needed.

Shared reporting functions use inclusive dates and integer cents. Charts include empty intervals. The prior period has the same number of days, with an option to compare the same dates one year earlier. The totals use the current state of records. Cancelled orders and enquiries are excluded from job counts, while their signed cash movements remain in the ledger. The on-time denominator is completed orders with both a handover and due date. The turnaround average excludes handovers before creation.

The client computes comparisons, live outstanding balances and production queues from one snapshot. Links into Finances carry either the selected range or a purchase ID. Postage expenses link directly to their orders. CSV generation is local and contains interval dates and numeric aggregates only.

## Responsive layout

The private shell centres the workspace at a maximum width of 1260 CSS pixels. The shared page heading groups search or period filters with the primary actions. Container queries rearrange these controls for the available content width, accounting for the sidebar. Reports use the same column boundaries for the chart, breakdown and lower sections. Customer profiles keep contact information and balances above order history and activity, with one reading column on phones. The new and edit order forms share a narrower reading width.

The private shell keys the content area by pathname. Brief CSS transitions accompany page changes, section switches, menus and dialogs when the device allows motion. Back and Forward use a fade without vertical motion, so scroll restoration remains stable. Filters and sort changes keep the same route content mounted. The sidebar, phone header and sticky Orders navigation stay in place during section changes.

StudioScreen remembers scroll offsets and list controls for up to 40 history entries in memory for the current signed-in session. It uses the router location key to restore the correct visit on Back. Searches stay out of URLs and persistent storage. Saving a new order replaces the form in history. On narrow screens a single rightward swipe from the left side of an order, customer or product detail can return to a known in-app history entry. Direct links fall back to the corresponding collection. The gesture leaves browser scrolling and pinch zoom alone. It ignores cancelled gestures, interactive controls, order editing, open dialogs, pending mutations and unsaved note or payment amounts.

## Production releases

The [release workflow](../.github/workflows/release.yml) promotes a published CRM image to the production tag in GHCR. One application-specific webhook tells Dokploy to pull that image. PostgreSQL and private R2 storage persist across releases. The HTTPS readiness endpoint checks both services before returning the release tag and build commit in response headers. GitHub checks that identity before reporting a successful rollout. See [deployment and recovery](deployment.md).

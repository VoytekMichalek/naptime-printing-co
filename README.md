# Naptime Printing Co

A private order book for personalised prints. Open [Orders](http://localhost:3017/admin/orders) to track customers, items, production, pickup and postage, payments, notes and photos. There is no checkout or payment processing.

Orders opens in [Kanban](http://localhost:3017/admin/orders). Each stage shows the earliest due orders first. Choose Manual priority to drag cards up or down, or tap a grip to change stage. Desktop users can also switch to [List](http://localhost:3017/admin/orders?view=list). See the [studio guide](docs/user-guide/getting-started.md).

Open [Completed](http://localhost:3017/admin/completed) for settled pickups and shipments. Handovers with a balance stay in Orders under Awaiting payment.

Use [Transactions](http://localhost:3017/admin/transactions) to record payments against orders, log upfront supply purchases and compare receipts with expenses. The [transactions guide](docs/user-guide/transactions.md) explains which amounts count in each period.

Open [Reports](http://localhost:3017/admin/reports) for cash flow, period comparisons, product demand, production queues and CSV exports. See the [reports guide](docs/user-guide/reports.md).

## Local setup

Use the tool versions in mise.toml and Docker Compose.

```sh
mise trust
mise install
mise exec -- pnpm install --frozen-lockfile
mise exec -- pnpm setup:local
mise exec -- pnpm services:up
mise exec -- pnpm ci:prepare
mise exec -- pnpm db:migrate:deploy
mise exec -- pnpm dev
```

Open [localhost:3017](http://localhost:3017). On a fresh database choose **Set up the first administrator**. Use FIRST_USER_TOKEN from the ignored root .env, enter your own name and email, and create a passkey. Users lets administrators invite someone else by private link. Each person gets their own passkey. See [getting started](docs/user-guide/getting-started.md).

PostgreSQL and local MinIO persist in named Docker volumes. The default runtime excludes the previous public catalogue and public submission endpoints. No product data is removed. The earlier site remains in apps/site for reference and its isolated regression tests.

See [local services](docs/setup.md), [architecture](docs/architecture.md), [testing](docs/testing.md), [private R2 and deployment](docs/deployment.md), [SOP adoption](docs/sop-adoption.md) and [readiness](docs/ready-to-deploy.md).

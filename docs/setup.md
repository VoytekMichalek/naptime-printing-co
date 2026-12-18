# Local setup

Follow the commands in [README](../README.md). setup:local writes independent random secrets to an ignored .env with mode 0600 and preserves an existing file. The first administrator creates a passkey using the setup token. After successful registration the token stops working and may be removed from the runtime environment. Keep a spare passkey for recovery.

The local app uses http://localhost:3017. Use the same hostname for setup, invitations and sign-in. PostgreSQL listens on loopback 55437, MinIO on 9017 and its console on 9018. The compose project and volumes keep their original names. The six starter product records remain available. The private Products library groups related orders and photos. Product links are optional. No catalogue import is needed.

For a local build without live reload, run these after the database setup.

```sh
mise exec -- pnpm --filter @naptime/web build
mise exec -- pnpm --filter @naptime/api build
PORT=3017 mise exec -- node apps/api/dist/server.js
```

Stop the running app before switching between the compiled and development servers. Ctrl-C stops the app and pnpm services:down stops its containers without deleting the volumes. Never point the test suite at the development database or R2.

The personal workspace currently uses private Cloudflare R2 for files and local PostgreSQL for order data. A fresh local setup defaults to MinIO. Storage changes require a restart. Changing S3_BUCKET alone does not copy existing objects. Keep the local MinIO volume until any required migration is verified. [Deployment](deployment.md) describes the R2 settings.

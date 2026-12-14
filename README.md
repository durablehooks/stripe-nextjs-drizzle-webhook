# Stripe webhooks with Next.js + Drizzle

Record paid invoices in minor currency units. This template accepts `invoice.paid` at `POST /webhook`, verifies the signature and writes one row per `invoice_id` to `payments`.

## Run the signed HTTP test

Use Node.js 26 and npm on macOS or Linux. Choose **Use this template** or clone the example.

```sh
git clone https://github.com/durablehooks/stripe-nextjs-drizzle-webhook.git
cd stripe-nextjs-drizzle-webhook
npm ci
npm test
```

After installation the test runs locally. No login, provider credentials, tunnel or deployment is needed. [test.js](test.js) starts the app with a temporary SQLite database on a free loopback port. It uses the pinned Durablehooks CLI (`dh dev --as stripe` and `dh trigger --dev`) to sign [fixture.json](fixture.json) with a disposable key.

| Request | Expected result |
| --- | --- |
| Body changed after signing | 401, rejected |
| First valid event | 201, row inserted |
| Repeat and fresh delivery of the same resource | 200, existing row preserved |

The test reads back the row, checks its values and removes the temporary state. To try a different payload, edit the synthetic fixture and the corresponding expectation in test.js, then rerun `npm test`.

## Adapt the handler

Start with [the route](app/webhook/route.js) and [handler.js](handler.js). Configure `STRIPE_WEBHOOK_SECRET` as a server-side secret. Never commit the key. The Stripe SDK checks `Stripe-Signature` without an API key. Keep the amount and currency together. An invoice can be marked paid outside Stripe, so use a different event if you need proof of a particular charge.

SQLite enforces uniqueness at insert time, including when two deliveries race. The app defaults to local.sqlite. Set DB_PATH for a persistent file or use shared storage across replicas and retain the unique constraint. If you add external work, enqueue it transactionally and make the consumer idempotent.

[Provider documentation](https://docs.stripe.com/webhooks/signature) · [Local webhook testing](https://durablehooks.com/docs/local-development) · [Durablehooks CLI](https://durablehooks.com/docs/cli) · [Apache 2.0](LICENSE)

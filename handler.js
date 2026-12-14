// Authenticate the original bytes before interpreting the signed payload.
import Stripe from "stripe";
import { drizzle } from "drizzle-orm/libsql";
import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

const payments = sqliteTable("payments", {
  invoiceId: text("invoice_id").primaryKey(),
  amountPaid: integer("amount_paid").notNull(),
  currency: text("currency").notNull(),
});

export async function handle(request) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response(null, { status: 503 });
  const body = Buffer.from(await request.arrayBuffer());
  let event;
  try {
    event = Stripe.webhooks.constructEvent(
      body,
      request.headers.get("stripe-signature") ?? "",
      secret,
    );
  } catch {
    return new Response(null, { status: 401 });
  }
  if (!event || typeof event !== "object")
    return new Response(null, { status: 400 });
  if (event.type !== "invoice.paid") return new Response(null, { status: 204 });
  const id = event.data?.object?.id;
  const value = event.data?.object?.amount_paid;
  if (
    typeof id !== "string" ||
    !id ||
    !Number.isSafeInteger(value) ||
    typeof event.data?.object?.currency !== "string"
  )
    return new Response(null, { status: 400 });

  // The unique business key makes concurrent retries safe in a single write.
  const db = drizzle("file:" + (process.env.DB_PATH || "local.sqlite"));
  try {
    await db.run(
      "CREATE TABLE IF NOT EXISTS payments (invoice_id TEXT PRIMARY KEY, amount_paid INTEGER NOT NULL, currency TEXT NOT NULL)",
    );
    const rows = await db
      .insert(payments)
      .values({
        invoiceId: id,
        amountPaid: value,
        currency: event.data.object.currency,
      })
      .onConflictDoNothing()
      .returning();
    const created = rows.length === 1;
    return new Response(null, { status: created ? 201 : 200 });
  } finally {
    db.$client.close();
  }
}

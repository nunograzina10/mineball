// Stripe webhook for Mine Ball Premium.
// Deploy: supabase functions deploy stripe-webhook --no-verify-jwt
// Secrets (set with `supabase secrets set`, never committed):
//   STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import Stripe from "npm:stripe@17";
import { createClient } from "npm:@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);
const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

async function save(userId: string, sub: Stripe.Subscription) {
  const item = sub.items.data[0];
  // Newer Stripe API versions keep the period end on the item, older ones on the subscription.
  // deno-lint-ignore no-explicit-any
  const end = (item as any)?.current_period_end ?? (sub as any).current_period_end;
  const active = ["active", "trialing", "past_due"].includes(sub.status);
  const { error } = await admin.from("subscriptions").upsert({
    user_id: userId,
    tier: active ? "premium" : "free",
    status: sub.status,
    interval: item?.price?.recurring?.interval ?? null,
    current_period_end: end ? new Date(end * 1000).toISOString() : null,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    stripe_subscription_id: sub.id,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

Deno.serve(async (req) => {
  const signature = req.headers.get("stripe-signature");
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature ?? "",
      Deno.env.get("STRIPE_WEBHOOK_SECRET")!,
    );
  } catch {
    return new Response("Bad signature", { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      // The app adds client_reference_id=<Supabase user id> to the Payment Link.
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.client_reference_id && session.subscription) {
        const sub = await stripe.subscriptions.retrieve(session.subscription as string);
        await save(session.client_reference_id, sub);
      }
    } else if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      const sub = event.data.object as Stripe.Subscription;
      const { data } = await admin.from("subscriptions")
        .select("user_id").eq("stripe_subscription_id", sub.id).maybeSingle();
      if (data) await save(data.user_id, sub);
    }
  } catch (e) {
    console.error(e);
    return new Response("Failed", { status: 500 });
  }
  return new Response("ok");
});

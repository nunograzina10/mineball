# Accounts and the Season Ticket

The app now has real sign-up and sign-in, a free plan and a paid Season Ticket, and a checkout. Until Supabase and Stripe are set up it runs on its own:

- **Accounts** are kept on the phone. The password is salted and hashed before it's stored. Data stays in localStorage, as before.
- **Checkout** runs in test mode inside the app. Card `4242 4242 4242 4242` succeeds and `4000 0000 0000 0002` is declined. No money moves and no card details are stored.

Once the values in `MB_CONFIG` at the top of the script in `index.html` are filled in, the same screens use Supabase for accounts and sync, and Stripe for payments.

## Free and Season Ticket

| | Free | Season Ticket |
|---|---|---|
| Players | 1 | Any |
| Rewards on the go | 1 at a time | Any |
| Your own goals | No | Yes |
| Session history | Last 3 | All |
| Progress by skill | No | Yes |
| Messages to your player | Yes | Yes |

The paid plan is called the Season Ticket. Price: €4.99 a month or €39.99 a year. The limits live in `FREE` and `PRICE`. The whole goal library is free for everyone.

Rules the code follows:

- Kids never see a price or a paywall. Every upgrade prompt sits behind the parent PIN, apart from the last onboarding card, which a free parent sees once, right after creating the PIN and before handing the phone over. Players get the same goals on both plans.
- Going back to Free removes nothing. Extra players, rewards and custom goals already added keep working. Only adding new ones is blocked.
- Families who already used the app with more than one player keep them.

## Setting up Supabase (accounts and sync)

1. Create a project at supabase.com. The free tier is enough. Pick an EU region for GDPR.
2. In the SQL editor, run [`supabase/schema.sql`](../supabase/schema.sql).
3. In Authentication, URL configuration, set the site URL to `https://nunograzina10.github.io/mineball/`.
4. Optional: enable Google and Apple under Authentication, Providers, then add `'google'` or `'apple'` to `MB_CONFIG.sso`. Apple needs an Apple developer account.
5. From Project settings, API, copy the project URL and the **anon public** key into `MB_CONFIG.supabaseUrl` and `MB_CONFIG.supabaseAnonKey`.

Never paste the `service_role` key into `index.html`. It bypasses row-level security, and this file is public.

## Setting up Stripe (payments)

1. In Stripe, stay in test mode. Create a product "Mine Ball Season Ticket" with two recurring prices: €4.99 monthly and €39.99 yearly.
2. Create a Payment Link for each price. Under After payment, choose to redirect to `https://nunograzina10.github.io/mineball/?checkout=done`.
3. Paste the two links into `MB_CONFIG.stripeMonthlyLink` and `MB_CONFIG.stripeYearlyLink`. The app adds the parent's user id and email to the link.
4. Turn on the customer portal and paste its login link into `MB_CONFIG.stripePortalLink`, so parents can cancel.
5. Deploy the webhook with the Supabase CLI:
   ```
   supabase functions deploy stripe-webhook --no-verify-jwt
   supabase secrets set STRIPE_SECRET_KEY=sk_test_... STRIPE_WEBHOOK_SECRET=whsec_...
   ```
6. In Stripe, Developers, Webhooks, add the function URL (`https://<project>.supabase.co/functions/v1/stripe-webhook`) with the events `checkout.session.completed`, `customer.subscription.updated` and `customer.subscription.deleted`. Its signing secret is the `STRIPE_WEBHOOK_SECRET` above.

Secret keys only go in Supabase secrets. The webhook is the only thing that can switch a parent to the Season Ticket.

## Still to do before charging real money

- A privacy policy and terms written for children's data, reviewed by a lawyer. Sign-up already asks the parent to confirm they're the parent or guardian, and Settings has "Delete account and all data".
- Business name and Stripe account verification, then switching Stripe to live mode.

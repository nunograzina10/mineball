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
| Countdown to the next session and warm-ups at home | Yes | Yes |

The paid plan is called the Season Ticket. Price: €4.99 a month or €39.99 a year. The limits live in `FREE` and `PRICE`. The whole goal library is free for everyone.

Rules the code follows:

- Kids never see a price or a paywall. Every upgrade prompt sits behind the parent PIN, apart from the last onboarding card, which a free parent sees once, right after creating the PIN and before handing the phone over. Players get the same goals on both plans.
- Going back to Free removes nothing. Extra players, rewards and custom goals already added keep working. Only adding new ones is blocked.
- Families who already used the app with more than one player keep them.

## Setting up Supabase (accounts and sync)

1. Create a project at supabase.com. The free tier is enough. Pick an EU region for GDPR.
2. In the SQL editor, run [`supabase/schema.sql`](../supabase/schema.sql).
3. In Authentication, URL configuration, set the site URL to `https://myneball.com/` and add `https://myneball.com/**` to the redirect URLs.
4. Optional: enable Google and Apple under Authentication, Providers, then add `'google'` or `'apple'` to `MB_CONFIG.sso`. Apple needs an Apple developer account.
5. Set up email through Resend, so confirm and reset emails reach real parents. Steps are in [EMAIL.md](EMAIL.md).
6. From Project settings, API, copy the project URL and the **anon public** key into `MB_CONFIG.supabaseUrl` and `MB_CONFIG.supabaseAnonKey`.

Never paste the `service_role` key into `index.html`. It bypasses row-level security, and this file is public.

## How sync keeps progress safe

- Every change is saved on the phone first, then sent to the family's row in `families`.
- `DB.synced` on the phone holds the last copy the phone and the account agreed on. It is never uploaded. Anything that differs from it hasn't been sent yet.
- If a send fails, the app tries again every 30 seconds while it's open, when the signal comes back, and the next time it opens.
- A send only replaces the version the phone last saw, checked with `updated_at`. If another phone saved in between, `joinFamily` in `index.html` joins the two copies first. Check-ins from both are kept and stars are counted from them. If both phones changed the same detail, the phone that is sending wins.
- Signing out waits for the last changes to be sent. Without a connection the app stays signed in, because signing out clears the phone.
- New fields on a player are joined without extra code. A new list of things with ids needs a line in `joinKid`.

## Setting up Stripe (payments)

1. In Stripe, stay in test mode. Create a product "Myneball Season Ticket" with two recurring prices: €4.99 monthly and €39.99 yearly.
2. Create a Payment Link for each price. Under After payment, choose to redirect to `https://myneball.com/?checkout=done`.
3. Paste the two links into `MB_CONFIG.stripeMonthlyLink` and `MB_CONFIG.stripeYearlyLink`. The app adds the parent's user id and email to the link.
4. Turn on the customer portal and paste its login link into `MB_CONFIG.stripePortalLink`, so parents can cancel.
5. Deploy the webhook with the Supabase CLI:
   ```
   supabase functions deploy stripe-webhook --no-verify-jwt
   supabase secrets set STRIPE_SECRET_KEY=sk_test_... STRIPE_WEBHOOK_SECRET=whsec_...
   ```
6. In Stripe, Developers, Webhooks, add the function URL (`https://<project>.supabase.co/functions/v1/stripe-webhook`) with the events `checkout.session.completed`, `customer.subscription.updated` and `customer.subscription.deleted`. Its signing secret is the `STRIPE_WEBHOOK_SECRET` above.

Secret keys only go in Supabase secrets. The webhook is the only thing that can switch a parent to the Season Ticket.

## Giving a Season Ticket without checkout

Some families should get the Season Ticket for free, such as coaches, clubs, testers or friends. There are two ways, and neither goes through Stripe. Run [`supabase/comped-access.sql`](../supabase/comped-access.sql) once in the SQL editor to set them up.

**Grant it to an email.** In the Supabase SQL editor:

```sql
select grant_season_ticket('coach@club.pt', '2027-06-30', 'Coach, U10');   -- until a date
select grant_season_ticket('tester@mail.pt', now() + interval '3 months');  -- for a while
select grant_season_ticket('family@mail.pt');                                -- no end date
select revoke_season_ticket('coach@club.pt');                               -- take it back
select * from comps order by granted_at desc;                               -- who has one
```

It works before the person signs up. The app picks it up the next time they open it signed in, as long as their email is confirmed. Granting again to the same email replaces the end date.

**Send an invite link.** The easiest way, and it works from a phone. Open Tickets on [the control centre](DASHBOARD.md), pick how many families and for how long, and share the link. It holds an access code, which the app uses by itself once the grown-up signs in, so nobody types anything.

**Hand out an access code.** Good for a poster or a printed sheet:

```sql
select create_access_code(90, 25, 'FC Foz U10 parents');      -- 90 days, up to 25 families
select create_access_code(365, null, 'Testers', '2027-01-31'); -- no use limit, stops working after January
update access_codes set expires_at = now() where code = 'MB7F3A91C2';  -- switch a code off
select * from access_codes order by created_at desc;            -- how many times each was used
```

Parents type the code on the Season Ticket screen, under checkout. The field only shows when they're signed in. Each family can use a code once, and the days are added on top of any time they already have.

How the app treats it:

- It counts as the Season Ticket everywhere, so the onboarding Season Ticket card and every upgrade prompt are skipped.
- Settings shows "On the house" with the end date, and there's nothing to cancel or bill.
- When the end date passes the account goes back to Free. As with cancelling, nothing they added is removed.
- If the family also pays through Stripe, the paid subscription is the one shown.
- Deleting the account also deletes its grant.

## Still to do before charging real money

- A lawyer's review of the draft [Terms](../terms.html) and [Privacy Notice](../privacy.html). What's left to fill in and ask is in [LEGAL_REVIEW.md](LEGAL_REVIEW.md). Sign-up already asks the parent to confirm they're the parent or guardian, and Settings has "Delete account and all data".
- Business name and Stripe account verification, then switching Stripe to live mode.

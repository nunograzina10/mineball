# The control centre

https://myneball.com/dashboard shows app usage, tickets, messages and health in one place. Only admin accounts can see the numbers.

## How it's locked

- `dashboard/` is a public page like the rest of the site, so it holds no data. Never put a number, a name or a secret key in it.
- The numbers come from `admin_dashboard()` in Supabase ([supabase/admin-dashboard.sql](../supabase/admin-dashboard.sql)). It checks the signed-in account against `public.admins` and gives everyone else an error.
- `public.admins` can't be read or changed from the app. Change it in the Supabase SQL editor. The commands are at the top of the SQL file.
- Families show as numbers, in the order they joined. Names, emails, messages, rewards and goals a family wrote never leave the database.
- You sign in with your normal Myneball account. If you're signed in to the app in the same browser, the page opens straight away.

An admin account can read everyone's numbers, so give it a password you don't use anywhere else.

## What isn't on it

- **Failed requests and waiting times.** They're in the Supabase logs, which need a secret key to read. The Health view links there.
- **Email results.** Deliveries, opens and bounces are in Resend.
- **Visits, demos and checkouts.** These need PostHog. See [ANALYTICS.md](ANALYTICS.md).

The Setup view lists all of this. Update it, with its date, when something gets connected. The page speed figures are typed into `SPEED` in `dashboard/dashboard.js`, because they're measured by hand.

## Changing it

Plain HTML, CSS and JavaScript with no build step. D3 and the Supabase library are copied into `dashboard/vendor/`, and the page's content security policy blocks scripts from anywhere else. If you add a skill, a sport or a session type to the app, add its label in the SQL too.

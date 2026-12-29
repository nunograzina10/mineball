# The control centre

https://myneball.com/dashboard shows app usage, tickets, messages and health in one place. Only admin accounts can see the numbers.

## How it's locked

- `dashboard/` is a public page like the rest of the site, so it holds no data. Never put a number, a name or a secret key in it.
- The numbers come from `admin_dashboard()` in Supabase ([supabase/admin-dashboard.sql](../supabase/admin-dashboard.sql)). It checks the signed-in account against `public.admins` and gives everyone else an error.
- `public.admins` can't be read or changed from the app. Change it in the Supabase SQL editor. The commands are at the top of the SQL file.
- Families show as numbers, in the order they joined. Names, emails, messages, rewards and goals a family wrote never leave the database.
- You sign in with your normal Myneball account. If you're signed in to the app in the same browser, the page opens straight away.

An admin account can read everyone's numbers, so give it a password you don't use anywhere else.

## Inviting early users

Tickets has a form that makes a link such as `https://myneball.com/?invite=MB7F3A91C2`. Families who open it and sign in get a Season Ticket for free, for the time you picked.

- The link holds an ordinary access code. The functions that make, list and stop them are in [supabase/admin-invites.sql](../supabase/admin-invites.sql), and only answer an admin.
- The app keeps the code on the phone until the grown-up signs in (`INVITE` and `Cloud.useInvite` in `index.html`). Sign-up also saves it on the account, in case the confirmation email is opened in another browser.
- If the link has no places left or was stopped, the app says so and the family carries on with the free plan.
- You see how many families used each link, not who.

## Social

Shows how posts did and what the social radar plans next, and sends it through Buffer. It has its own functions, table and file. See [SOCIAL_RADAR.md](SOCIAL_RADAR.md).

- **Results** adds up `metrics` in `social_posts` over 7 days, 4 weeks or 8 weeks. A post counts on the day it went out, so its column keeps growing for a while.
- Buffer refreshes the counts once a day, for 30 days after a post. The `social` function collects them.
- A count the network doesn't give stays empty. TikTok often reports 0 reach on a video with many views, so a reach of 0 is treated as not given.
- Posts put up by hand aren't in Buffer, so they have no counts.
- **From social to Myneball** comes from PostHog through `admin_social_visits()` ([supabase/social-visits.sql](../supabase/social-visits.sql)). See [SOCIAL_RADAR.md](SOCIAL_RADAR.md#counting-sign-ups).

## Changing the words

Words lists every text in the app in the three languages. A change is live as soon as it's saved. The functions behind it are in [supabase/texts.sql](../supabase/texts.sql). See [LANGUAGES.md](LANGUAGES.md).

## What isn't on it

- **Failed requests and waiting times.** They're in the Supabase logs, which need a secret key to read. The Health view links there.
- **Followers and profile visits.** Buffer's API only has counts for each post. The totals are in the Instagram and TikTok apps.
- **Email results.** Deliveries, opens and bounces are in Resend.
- **Visits, demos and checkouts.** These need PostHog. See [ANALYTICS.md](ANALYTICS.md).

The Setup view lists all of this. Update it, with its date, when something gets connected. The page speed figures are typed into `SPEED` in `dashboard/dashboard.js`, because they're measured by hand.

## Changing it

Plain HTML, CSS and JavaScript with no build step. D3 and the Supabase library are copied into `dashboard/vendor/`, and the page's content security policy blocks scripts from anywhere else. If you add a skill, a sport or a session type to the app, add its label in the SQL too.

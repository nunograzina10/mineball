# Myneball

Gamified goals for young football and basketball players (ages 5 to 12) and their parents. MVP. The sport is picked on the homepage and set per player.

**Live:** https://myneball.com/

- Kids get 3 bite-sized, age-matched goals before each training, game or tournament.
- After the session they check in and earn stars, levels, medals and parent-set rewards.
- Parents get a PIN-protected area with skill progress, history, messages, custom goals and coaching tips.

Single static `index.html`, no build step. Accounts and data are stored in the browser until Supabase is configured, and Season Ticket checkout runs in test mode until Stripe is. It's in English, Portuguese and Spanish, and the texts can be edited live, see [docs/LANGUAGES.md](docs/LANGUAGES.md). Usage stats (PostHog, EU) stay off until a key is added and a grown-up says yes. Account and welcome emails go out through Resend. The admin-only control centre is at `/dashboard`, see [docs/DASHBOARD.md](docs/DASHBOARD.md). For the rest, see [docs/ACCOUNTS_AND_PREMIUM.md](docs/ACCOUNTS_AND_PREMIUM.md), [docs/EMAIL.md](docs/EMAIL.md), [docs/ANALYTICS.md](docs/ANALYTICS.md) and [docs/PRODUCT_SCOPE.md](docs/PRODUCT_SCOPE.md).

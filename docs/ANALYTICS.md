# Usage stats (PostHog)

Myneball counts how the app is used with PostHog, hosted in the EU. Nothing loads until `MB_CONFIG.posthogKey` is filled in, and after that nothing is sent until a grown-up says yes.

The project key is set and the project is live. Headless browsers are filtered out by PostHog as bots, so automated tests need `opt_out_useragent_filter:true` added to the init config locally.

## Setting it up

1. Create an account at [eu.posthog.com](https://eu.posthog.com). Pick the **EU** cloud, so data stays in Frankfurt.
2. Create a project called Myneball.
3. In Settings, Project, General, copy the **Project API key**. It starts with `phc_`.
4. Paste it into `MB_CONFIG.posthogKey` near the top of the script in `index.html`. Leave `posthogHost` as `https://eu.i.posthog.com`.
5. In Settings, Project:
   - Under General, turn on **Discard client IP data**. `privacy.html` says the IP address is discarded, so keep this on.
   - Under Replay, turn on **Record user sessions**. Replay only starts on the screens listed below.
   - Under Web analytics, add `https://myneball.com` to the authorized URLs.
6. Sign the PostHog DPA (Settings, Organization, Legal) before going live.

The key is a public key and is meant to be in the page. Never paste a PostHog personal API key (`phx_`) into `index.html`.

## The consent question

A grown-up is asked once, in a strip at the bottom of the welcome page, sign-in, the Season Ticket or the grown-ups area. Players never see it. The answer is kept in `mineball.stats` on that phone, and can be changed in Grown-ups, Settings, Usage stats.

- **Yes:** events are sent, PostHog keeps a random id in local storage, the parent account is identified by its Supabase user id, and grown-up screens are replayed with all text and inputs masked.
- **No:** PostHog never loads, and its local storage keys are removed.
- **No answer yet:** nothing is sent. Set `posthogBeforeChoice:true` to count anonymous visits in memory only until they answer (no storage, no replay, no identify). Check that with whoever reviews the privacy notice before switching it on.

## What is never sent

Player names, ages, messages, rewards, goal text, the parent's email or name, or anything typed. Autocapture is off, so button labels and typed text are never collected. Event properties are only screen names, sports, plan, counts and true or false.

Session replay runs only on `welcome`, `auth`, `ob`, `premium`, `checkout` and `paid`, with every piece of text masked. Player screens (home, plan, check-in, celebration, trophies) and the grown-ups area are never replayed.

## Events

Every screen change is a `$pageview` with a `screen` property, and the screen is added to `$current_url`, such as `https://myneball.com/#home` or `https://myneball.com/basketball#home`. `$pathname` stays `/` or `/basketball`, so web analytics splits the two sports. Events from the Try it with Leo demo carry `demo: true`; filter them out of real numbers.

| Event | When | Properties |
|---|---|---|
| `stats_allowed` | A grown-up says yes | |
| `sport_switched` | Football or basketball on the welcome page | `sport` |
| `language_changed` | A language picked on the welcome page or in Settings | `to` (en, pt or es) |
| `demo_started` | Try it with Leo | `sport` |
| `signup_started`, `signin_started` | The account screen is opened | `from` |
| `sso_started` | Continue with Google or Apple | `provider` |
| `signup_email_sent` | Sign-up needs the email confirmed | |
| `signed_up`, `signed_in` | Account created or signed in | `cloud` |
| `onboarding_step_viewed` | Each onboarding card: 1 who you are, 2 the player, 5 the PIN, 7 the Season Ticket. Cards 3, 4 and 6 are gone, and the numbers were kept so older stats still line up | `step`, `adding_player` |
| `player_created` | Onboarding saves a player | `sport`, `adding_player`, `players` |
| `paywall_viewed` | Season Ticket card or screen shown | `reason` (onboarding, kids, rewards, goals, reports, settings) |
| `plan_interval_selected` | Monthly or Yearly tapped | `interval` |
| `checkout_started` | Continue to checkout | `interval`, `mode` (stripe or test), `from` |
| `checkout_declined` | Test card declined | `mode` |
| `checkout_completed` | Back from Stripe with the plan active, or test payment done | `interval`, `mode` |
| `access_code_redeemed` | An access code worked | `from` (invite link or typed) |
| `onboarding_completed` | The phone is handed to the player | `plan` |
| `goals_locked` | Three goals promised for a session | `type`, `sport`, `scheduled`, `replanned` |
| `warmup_done` | A warm-up at home was finished | `counted` (`taps`, `clock` or `once`) |
| `session_checked_in` | Check-in finished | `type`, `sport`, `goals_done`, `goals`, `stars`, `level_up`, `new_medals`, `reward_unlocked`, `sessions` |
| `reward_added`, `reward_given`, `message_saved`, `next_session_set`, `custom_goal_added` | Grown-up actions | `type` on `next_session_set`, `about` (`goal` or `own`) on `message_saved` |
| `message_thanked` | The player said thanks for a message | |
| `billing_portal_opened`, `plan_cancelled` | Managing the plan | `mode` on `plan_cancelled` |
| `signed_out`, `account_deleted` | The PostHog id is reset straight after | |
| `landing_try_answered` | A goal answered in the try-it card on the landing page | `goal` (1 to 3), `answer`, `all_answered` |
| `landing_try_again`, `landing_shot` | Try it again, or the ball shot on the landing pitch or court | `sport` on `landing_shot` |
| `landing_age_picked`, `landing_more_goals` | An age picked, or more sample goals asked for, on the landing page | `age`, `times` |
| `player_editor_opened`, `player_saved` | My player opened, and closed with something changed. Every choice is kept as it is made, so there is no save button | `tab`, `from`, `sport` |
| `album_opened`, `album_page_turned` | My season opened from a celebration, or an older session opened in it | `from` |
| `goal_animation_played` | A goal's animation played | `where` (board, album, landing, setup, warmup or checkin) |
| `goal_read_aloud` | Read it to me on the goal board. The button is hidden for now, so nothing is sent | |
| `feedback_started`, `feedback_copied` | The feedback form opened the mail app, or the message was copied | `kind`, `from` |
| `pin_forgotten` | Forgot the parent PIN | |
| `moved_from_old_address` | A family's players came over from the old github.io address | `signed_in_again` |

## Suggested insights

- **Sign-up funnel:** `$pageview` screen = welcome, `signup_started`, `signed_up`, `player_created`, `onboarding_completed`.
- **Paid funnel:** `paywall_viewed`, `checkout_started`, `checkout_completed`, broken down by `reason`.
- **Retention:** first event `player_created`, returning event `session_checked_in`, weekly.

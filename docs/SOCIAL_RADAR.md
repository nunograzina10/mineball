# The social radar

Every morning the radar looks at what people in football, basketball and kids' sport are talking about, plans posts for Instagram and TikTok, and draws them. The [Social view](https://myneball.com/dashboard#social) on the control centre shows the plan. Once Buffer is connected there, posts go out by themselves.

## How it fits together

| Part | Where | What it does |
|---|---|---|
| Plan | `social_signals` and `social_posts` in Supabase ([social-radar.sql](../supabase/social-radar.sql)) | What the radar saw, and every post with its time, caption, marks and results |
| Studio | [social/studio](../social/studio) | Draws pictures and videos with the app's own players and goals |
| Posting | [supabase/functions/social](../supabase/functions/social/index.ts) | Woken every 5 minutes. Sends due posts to Buffer and collects links and results |
| Page | `dashboard/social.js` | Shows the plan. Edit, hold, skip, post by hand, pause, connect Buffer |

- A post is taken once, so it can't go out twice. If Buffer's answer is lost, the post is marked "Needs a look" and never sent again by itself.
- A post more than 2 hours late isn't sent. A line about tonight's match is wrong tomorrow.
- The `social` bucket is public, because Buffer has to fetch the files. Nothing private goes in it.

## Setting it up

1. Run `supabase/social-radar.sql`, then deploy the `social` function with JWT checks off. It checks its own secret.
2. Instagram has to be a professional account. TikTok can be any account.
3. Connect both in Buffer. The free plan covers three channels.
4. Make a key at https://publish.buffer.com/settings/api that can read the account, read and write posts, and read results.
5. Paste it in the Social view. It's kept in the Supabase Vault and can't be read back.

We post through Buffer because TikTok keeps posts from unreviewed apps private.

To stop everything, press Pause posting, or run `update public.social_settings set autopost = false;`

## The daily run

1. **See how posts did.** Read the last 30 days of `social_posts` with `metrics`. After about 20 posts on a network, trust our own best times and formats over the table below.
2. **Look around.** Matches today and in the next 3 days, Portuguese players abroad, national teams, kids' sport news, school dates, and formats people are copying this week. Use at least: abola.pt, record.pt, ojogo.pt, flashscore.pt, fpb.pt, fpf.pt, and a recent list of Instagram and TikTok trends.
3. **Write signals.** Three to six, each with a source and the day it stops mattering. Written in plain English, because the page is in English.
4. **Score ideas** and keep the plan full for the next 3 days: at most one new post a day on each network, two on a big match day.
5. **Draw, look at every picture, then upload.** Watch the video frame by frame at the scene changes.
6. **Insert the posts** and tell the owner what goes out today, when, for whom and why.

Never change a post the owner edited, held or skipped. If something planned has gone stale, skip it and say so.

### Marks, from 0 to 5

Score is `fit * 6 + heat * 5 + share * 5 + signup * 4`, out of 100. Below 60, don't post it.

- **fit:** right for a parent of a kid aged 5 to 12 who plays football or basketball. 5 means they could use it this week.
- **heat:** how much people talk about it today. 5 is a derby or a national team match.
- **share:** would a parent send it to the other parent or the team chat?
- **signup:** does it lead to trying Myneball? 5 needs a reason to open the app today.

Over a week, aim for about two posts on a trend, two that teach something, one that encourages, and one about the app.

### Who and when

Parents in Portugal, in European Portuguese. Speak to grown-ups and never to children. English and Spanish can follow, with `lang`.

| | Start with (Lisbon time) | Avoid |
|---|---|---|
| Instagram | Weekday evenings 18:00 to 21:00, Wednesday 12:00, Thursday 9:00 | Friday |
| TikTok | Evenings 18:00 to 22:00, Saturday, Sunday 9:00 | Early morning |

For a match, post 2 hours before kick-off. For a result, the next morning at the latest. Published studies disagree about TikTok, so our own numbers win as soon as there are enough.

### Copy

- [AVOID_AI_TELLS.md](AVOID_AI_TELLS.md) applies here too. No emojis and no dashes.
- The first line has to work alone. End with one question a parent can answer in a few words.
- Three or four hashtags. Links in captions can't be tapped, so say the link is in the bio.
- Check every fact about a real person or match with two sources. No fact, no post.
- No club crests, no photos or drawings of real players, no betting, no jokes about injuries or a losing side, nothing that suggests a player or a club backs Myneball.
- Don't promise results, and don't invent parents, numbers or quotes.
- Say "começar é grátis". Only push the Season Ticket once checkout takes real payments (`MB_CONFIG` in `index.html` has test links until then).

## Drawing a post

`node social/studio/render.mjs post.json outdir` needs Playwright and ffmpeg. The JSON is in [social/examples](../social/examples). A post has `slides` for a carousel or a picture, `video` for a video, or both. `gif: true` also makes a GIF.

- `cover`: a goal's drawing with a headline and a line under it
- `play`: a goal played out, with an optional number
- `say`: a line struck through, and what to say instead
- `end`: the last thing to do, with the address

`goal` is the id of a goal in `index.html`. It stops with an error if words don't fit, or if there's a dash or an emoji in them.

GIFs are for chats and by-hand posts, because Instagram and TikTok take video. Trending sounds can't be added through Buffer, so videos carry our own drum beat. To use a trending sound, post by hand and add it in TikTok.

## Uploading and inserting

```sql
insert into public.social_tickets default values returning ticket;  -- works for 30 minutes
```

```sh
curl -X PUT --data-binary @post-1.jpg -H 'Content-Type: image/jpeg' \
  "https://yupvlozyvvdectcwzzxb.supabase.co/functions/v1/social?ticket=TICKET&path=2027-01-02-devagar/2027-01-02-devagar-1.jpg"
```

Then add one row to `social_posts` for each network. `media` is a list of `{"path", "alt"}`, with alt text in the post's language. Keep the JSON it was drawn from in `spec`. Posts live in the database, so a normal day needs no commit.

## Counting sign-ups

Put these in the bios, so PostHog can tell them apart:

- Instagram: `https://myneball.com/?utm_source=instagram&utm_medium=social`
- TikTok: `https://myneball.com/?utm_source=tiktok&utm_medium=social`

Only visitors who accept statistics are counted.

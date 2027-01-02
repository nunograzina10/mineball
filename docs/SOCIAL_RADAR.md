# The social radar

Every morning the radar looks at what people in football, basketball and kids' sport are talking about, plans posts for Instagram and TikTok and Stories for Instagram, and draws them. The [Social view](https://myneball.com/dashboard#social) on the control centre shows the plan. Once Buffer is connected there, posts go out by themselves.

## How it fits together

| Part | Where | What it does |
|---|---|---|
| Plan | `social_signals` and `social_posts` in Supabase ([social-radar.sql](../supabase/social-radar.sql)) | What the radar saw, and every post with its time, caption, marks and results |
| Studio | [social/studio](../social/studio) | Puts the words over the photographs in [social/shots](../social/shots), as pictures and videos |
| Posting | [supabase/functions/social](../supabase/functions/social/index.ts) | Woken every 5 minutes. Sends due posts to Buffer and collects links and results |
| Page | `dashboard/social.js` | Shows the plan. Edit, hold, skip, post by hand, pause, connect Buffer |

- A post is taken once, so it can't go out twice. If Buffer's answer is lost, the post is marked "Needs a look" and never sent again by itself. The next runs look for it in Buffer's own list and mark it live, or say that it never went out.
- A post more than 2 hours late isn't sent. A line about tonight's match is wrong tomorrow.
- The `social` bucket is public, because Buffer has to fetch the files. Nothing private goes in it.

## Setting it up

1. Run `supabase/social-radar.sql`, then deploy the `social` function with JWT checks off. It checks its own secret.
2. Instagram has to be a professional account. TikTok can be any account.
3. Connect both in Buffer. The free plan covers three channels.
4. Make a key at https://publish.buffer.com/settings/api that can read the account, read and write posts, and read results.
5. Paste it in the Social view. It's kept in the Supabase Vault and can't be read back.

We post through Buffer because TikTok keeps posts from unreviewed apps private.

To stop everything, press Pause posting, or run `update public.social_settings set autopost = false where id;`

## The daily run

1. **See how posts did.** Read the last 30 days of `social_posts` with `metrics`. After about 20 posts on a network, trust our own best times and formats over the table below.
2. **Look around.** Matches today and in the next 3 days, Portuguese players abroad, national teams, kids' sport news, school dates, and formats people are copying this week. Use at least: abola.pt, record.pt, ojogo.pt, flashscore.pt, fpb.pt, fpf.pt, and a recent list of Instagram and TikTok trends.
3. **Write signals.** Three to six, each with a source and the day it stops mattering. Written in plain English, because the page is in English.
4. **Score ideas** and keep the plan full for the next 3 days: at most one new post a day on each network, two on a big match day, and one Story a day on Instagram, two on a match day.
5. **Make the posts, look at every picture, then upload.** Watch the video frame by frame at the scene changes.
6. **Insert the posts** and tell the owner what goes out today, when, for whom and why.

Never change a post the owner edited, held or skipped. If something planned has gone stale, skip it and say so.

### The afternoon check

At about 16:45 the radar takes a second, shorter look, in time for the evening posts.

1. Look for news since the morning, then read every post due before noon tomorrow against it.
2. Correct, hold or skip anything the news has overtaken.
3. Swap in a new idea only if it scores at least 10 more than the post it replaces, and there's time to draw it and check it. Move the replaced post to a free day if it will still be true then.
4. Keep to the same number of posts a day. If nothing changed, say nothing.

### Marks, from 0 to 5

Score is `fit * 6 + heat * 5 + share * 5 + signup * 4`, out of 100. Below 60, don't post it.

- **fit:** right for a parent of a kid aged 5 to 12 who plays football or basketball. 5 means they could use it this week.
- **heat:** how much people talk about it today. 5 is a derby or a national team match.
- **share:** would a parent send it to the other parent or the team chat?
- **signup:** does it lead to trying Myneball? 5 needs a reason to open the app today.

Over a week, aim for about two posts on a trend, two that teach something, one that encourages, and one about the app.

### Who and when

Parents in Portugal, in European Portuguese. Speak to grown-ups and never to children. In Portuguese the sport is always "basket" or "basketball", in pictures, captions and hashtags (`#basket`, `#minibasket`), and never "basquete", "básquete" or "basquetebol". English and Spanish can follow, with `lang`.

| | Start with (Lisbon time) | Avoid |
|---|---|---|
| Instagram | Weekday evenings 18:00 to 21:00, Wednesday 12:00, Thursday 9:00 | Friday |
| TikTok | Evenings 18:00 to 22:00, Saturday, Sunday 9:00 | Early morning |

For a match, post 2 hours before kick-off. For a result, the next morning at the latest. Published studies disagree about TikTok, so our own numbers win as soon as there are enough.

### Stories

A post finds new people. A Story is mostly seen by people who already follow or who tap the profile picture, so its job is to get a reply and send them to the link in the bio.

- One a day of 2 or 3 frames, up to 5 for how the app works. On a match day, one before kick-off and one the next morning.
- One idea in each frame. The first frame has to make sense alone, and the last one asks for one thing: a reply, the latest post, or the link in the bio.
- Over a week, aim for three that ask a question, two that go with a match or a post, and one or two about the app. In 2026, replies to Stories more than doubled for small accounts ([Metricool](https://metricool.com/stories-instagram/)).
- Start with these times, then trust our own numbers: 8:45 on the way to school, 17:00 to 18:30 around training, 20:00 to 20:45 after dinner.
- Never repeat the words of a post from the same day.
- Buffer sends the frames by itself, up to 10 in a row. Captions, polls, music and tappable links only work when somebody finishes the Story on a phone, so ask for a reply in the words and say the link is in the profile.
- A Story is gone after a day. The one about how the app works should be kept as a Highlight, which has to be done in the Instagram app.

In `social_posts` a Story has `format` `story`, `platform` `instagram`, its own `slug` and an empty `caption`.

### Posts about an event

A post that goes out after an event has to be about what really happened there. This is the owner's rule.

- Write it after the event ends, with the result and one thing from it that a parent can use. If the result would leave the words unchanged, they aren't good enough.
- Check the final score and anything else you name with two sources published after the end. A live page from half-time isn't one.
- If it has to be planned earlier, insert it as `held`, and set a check for soon after the end that rewrites the words, draws it again and only then makes it `planned`. If the result can't be confirmed, skip it.
- Every morning, go through the queue for anything an event has overtaken: a score, a winning run, an injury, a postponed match, or words like "tonight" and "tomorrow".
- Say the score plainly. Half the parents support the other side, so never celebrate or tease.

### Copy

- [AVOID_AI_TELLS.md](AVOID_AI_TELLS.md) applies here too. No emojis and no dashes.
- The first line has to work alone. End with one question a parent can answer in a few words.
- Three or four hashtags. Links in captions can't be tapped, so say the link is in the bio.
- Check every fact about a real person or match with two sources. No fact, no post.
- No club crests, no photos or drawings of real players, no betting, no jokes about injuries or a losing side, nothing that suggests a player or a club backs Myneball.
- Don't promise results, and don't invent parents, numbers or quotes.
- Say "começar é grátis". Only push the Season Ticket once checkout takes real payments (`MB_CONFIG` in `index.html` has test links until then).

## Making a post

`node social/studio/render.mjs post.json outdir` needs Playwright and ffmpeg. There are posts to copy in [social/examples](../social/examples). A post has `slides` for a carousel or a picture, `video` with `scenes` for a video, `story` for the frames of a Story, or any of them together. `gif: true` also makes a GIF.

Each slide or scene has a `shot` (a picture) or a `move` (a short film, videos only), and the words on it:

- `h` is the headline and `p` the line under it.
- `n` puts a gold number in front, for steps that have an order.
- `was` is what people usually say, struck through above the headline.
- `mark: true` shows the logo, on the first slide. `link` shows the address, on the last.
- In a video, `dur` is seconds. For a move, `from` is where in the film to start and `speed` how fast it runs.

It stops with an error if words don't fit, or if there's a dash or an emoji in them.

### The look

**No kids, drawn or photographed.** The owner asked for something more premium than the app's players. Every picture is one real object, lit like a night match, with a dark space above it for the words.

- **Objects** set the scene: `night-ball`, `penalty-spot`, `goal-ahead`, `in-the-net`, `court-ball`, `hoop`, `sandals`, `seat`, `seat-belt`, `hallway`.
- **The tactics table** explains a move, with painted table football players on round bases, which was the owner's idea. Violet is the kid's team, cream is the other team, the coach wears a dark tracksuit, and gold is the run or the pass: `table-shoulder`, `table-chase`, `table-hands`, `table-mates`, `table-call`, `table-coach`, `penalty`, `penalty-side`, and the move `dribble`.
- **The court** is the same for basketball: `court-call`, `court-mates`, `court-shot`. Basketball players always wear sleeveless jerseys, never a football shirt, and stand on wood.
- The figures are toys, never portraits. No crests, numbers, real club kits, or a likeness of a real player.

In a Story the words sit lower, so `seat`, `seat-belt`, `hallway`, `hoop` and `goal-ahead` get in their way.

Use a picture once in a post, and never open two posts in a week with the same one. A new scene is `player(x, y, side, pose=...)`, or `hooper(...)` for basketball, and a new pose is one line in `POSES`. When none fits, make a new one in `social/shots/scenes.py`: it takes about a minute to render, and each one is a short function. Keep the subject in the lower half, and look at it full size before using it.

```sh
uv venv -p 3.13 /tmp/bl && uv pip install -p /tmp/bl/bin/python bpy==5.3.1 numpy
/tmp/bl/bin/python social/shots/scenes.py night-ball social/shots --spp 36
```

GIFs are for chats and by-hand posts, because Instagram and TikTok take video. Trending sounds can't be added through Buffer, so videos carry a low pulse of our own. To use a trending sound, post by hand and add it in TikTok.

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

The Social view shows how many of them made an account, added a player, started checkout and bought a Season Ticket. A person counts under the network and the day of their first visit from social, and only what they did after it. A link without `utm_source` still counts when Instagram or TikTok shows as the referrer. The app's own test card doesn't count as a sale.

To set it up, run `supabase/social-visits.sql`, then paste a PostHog personal key on the page. Make it for this project only, with read access to Query and nothing else. It's kept in the Supabase Vault and can't be read back.

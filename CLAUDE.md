# Myneball: rules for anyone changing this repo

- The app is a single static `index.html`. There's no build step, and it's hosted on Cloudflare Pages at https://myneball.com/, from `main`. GitHub Pages stays on, because the old address (https://nunograzina10.github.io/mineball/) sends people and their saved players to the new one.
- A shared link shows the picture of the sport on screen. Football uses `/` and `share.jpg`, basketball uses `/basketball` and `share-basketball.jpg`. Chat apps only read the tags in `index.html` and `basketball.html`, so change the share title or description in both. Give a changed picture a new file name, because chat apps keep the old one.
- The default style is Midnight: dark violet, with gold for stars and rewards, neon glow on state. Screens load without a glitch; the glitch is kept for the header twitch, the sport switch and celebrations.
- The app is in English, Portuguese and Spanish. Every text a visitor sees goes through `tt()`, with its translation in `lang/pt.json` and `lang/es.json`. Run `node tools/check-lang.js` before pushing. Nuno edits texts live from the Words view in the dashboard. See [docs/LANGUAGES.md](docs/LANGUAGES.md).
- `/dashboard` is public and must hold no data. Its numbers come from an admin-only function in Supabase. See [docs/DASHBOARD.md](docs/DASHBOARD.md).
- Social posts are planned, drawn and sent by the social radar. Follow [docs/SOCIAL_RADAR.md](docs/SOCIAL_RADAR.md). Its pictures are rendered objects, never the app's drawn kids, at the owner's request.
- An address that doesn't exist shows `404.html`. `wrangler.jsonc` tells Cloudflare to do that, so keep both. The page can appear at any depth, so its links start with `/`. Its 3D pitch is a changed copy of `SCENE` in `index.html`, so a change to the welcome header has to be made there too.
- **Always follow [docs/AVOID_AI_TELLS.md](docs/AVOID_AI_TELLS.md).** Nothing should look or read as if it was built with AI. Check every change against it before pushing.
- Test at a 390px phone width, in Midnight and with reduced motion, before pushing.

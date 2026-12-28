# Myneball: rules for anyone changing this repo

- The app is a single static `index.html`. There's no build step, and it's hosted on Cloudflare Pages at https://myneball.com/, from `main`. GitHub Pages stays on, because the old address (https://nunograzina10.github.io/mineball/) sends people and their saved players to the new one.
- The default style is Midnight: dark violet, with gold for stars and rewards, neon glow on state. Screens load without a glitch; the glitch is kept for the header twitch, the sport switch and celebrations.
- **Always follow [docs/AVOID_AI_TELLS.md](docs/AVOID_AI_TELLS.md).** Nothing should look or read as if it was built with AI. Check every change against it before pushing.
- Test at a 390px phone width, in Midnight and with reduced motion, before pushing.

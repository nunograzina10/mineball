# Avoid the "built with AI" look

This is a standing rule for Mine Ball. Check every change against this list before it ships.

## Visual design
- **No emojis** anywhere in the UI or content. Use the app's own line-icon set, one consistent style and stroke.
- **One idea for colour.** In Midnight: violet marks interaction and selection, gold marks stars, rewards and earned things. Cyan and magenta only show up for a moment inside a glitch. Don't add a third accent.
- **Glow means state.** Neon glow is only for something selected, active, earned or just won, such as a chosen option, the active tab, PIN dots, earned medals or the star count. No glow on every card, heading, body text or container.
- **No decorative gradients.** No aurora or radial page backgrounds, no purple-to-indigo washes, and no gradient text. Surfaces are flat colour fields. The only gradient left is the medal, which is a physical object.
- **No decorative textures**, such as scanlines, noise or glassmorphism, unless they carry meaning.
- **Don't box everything.** Avoid cards inside cards, and don't put every block in a bordered tile. Group with spacing and headings.
- **No rows of identical cards.** Stats sit in one scoreboard strip with one figure leading, not three equal tiles.
- **Drawings explain, they don't decorate.** Every goal has its own chalk drawing, kept in `DRAW` in `index.html`. White is the set-up and gold is the part the goal asks for. A new goal needs a short name and a drawing there. The album is the one pale surface, because it is a printed page.
- **Vary the shapes.** Cards, buttons, inputs and chips don't all share one corner radius.

## Typography
- **No Inter, Roboto or system defaults as the identity.** Headings use Barlow Condensed and body text uses Barlow. They come from one family, like kit lettering.
- **No uppercase eyebrows with wide letter-spacing.** Labels are sentence case.
- **Use plain numbers** for ordered steps (1, 2, 3), never "01 / 02 / 03".
- **Headlines say something concrete** about the product. No slogans like "Small goals. Big steps."

## Copy
- **No em dashes or en dashes.** Use full stops, commas or "and".
- **No buzzwords.** Avoid seamless, unlock your potential, empower, leverage, journey, elevate, delve, and "best-in-class".
- **Avoid reflexive triads** ("X, Y, and Z" rhythms) and "not just X but Y" constructions.
- **Be specific and plain.** Talk about training, matches, goals, stars and parents. Don't promise outcomes you can't prove.
- **No fake proof.** No invented testimonials, user counts or round-number stats.
- **Sample data uses realistic local names** (Leo, Tomás, Rui), never John Doe or Acme.

## Motion
- **Motion responds to something.** It plays on a screen change, a card swipe, a reward, a level-up or a button press. Nothing animates on a loop with no reason. No fade-up on scroll, and no glitch when a screen or onboarding card loads. The one exception is the try-it card on the welcome screen: it plays its three ticks and the medal once, the first time it is scrolled fully into view, and never again after that or after a tap. The welcome header background also moves on a loop at the owner's request: mown-grass stripes drift slowly and a chalk passing move replays every 9 seconds. It stays low contrast, pauses off screen and is still under reduced motion. Its colour fades into the page at the bottom through a mask. That fade is the one other allowed gradient, because it removes an edge rather than adding a colour wash. Headers also twitch on their own at the owner's request: in Midnight, one header that is fully on screen glitches every 6 to 15 seconds. This never happens under reduced motion or in a hidden tab. Also at the owner's request, Leo's card on the welcome screen half turns on its own every 7 seconds while it is fully on screen, so people see it can be flipped. It stops for good after the first tap, drag or tab, and never plays under reduced motion or in a hidden tab. A moment after each half turn, the Before, After and Stars tabs lift one after another, until one of them is tapped, with the same limits. On the home screen, the grown-up's message rolls slowly across the space under the header, also at the owner's request. It only rolls when it is too long to fit, a tap pauses it, and under reduced motion it stands still and wraps.
- **Motion that answers a touch.** The player card turns with the finger while it is dragged, settles on the nearer face when let go, and turns over when tapped. When an account has more than one player, home follows a sideways swipe, the next player's name shows at the edge, and the screen slides to them. A swapped goal card flies off and a new one is dealt. On the chalkboard, Show the move and the 1, 2 and 3 tabs play the goal's drawing: players and ball follow their own lines once, then stop. A check-in answer plays the same move faster and turns to the next goal. Each drawing plays for one to three seconds, because the movement is the instruction. The Season Ticket stub tears off when Continue to checkout is pressed. The jersey editor slides up from the bottom when the player taps their shirt, and slides away when closed. Opening the warm-ups on home fades them in under each goal. A single foil light crosses a new player's card once, when onboarding finishes. After check-in the three moves run together as one, the stars count up, the level bar fills and the level ladder slides up one rung. New stickers land on their album page one after another, only when the album is opened from a check-in. Under reduced motion none of them animate.
- **Movement keeps your place.** Screens slide in from the side their tab sits on, or from below when they are a step further in. The pill behind a chosen tab slides to the new tab. The goal card picked on the plan screen grows into the board on home. Bars and star counts start from the value the player last saw, so new stars are seen arriving. On check-in the answer's ball flies up to its goal number and its stars rise beside it. On the welcome page, tapping an age plays one real goal for that age.
- **Presses are plain.** A button sinks slightly and comes back. It never glitches. Phones that support it give a short buzz when goals are set, an answer is picked, a warm-up is ticked, a medal is turned or a PIN is wrong.
- **Grown-up screens hold still.** Headers in the grown-ups area, the PIN, the Season Ticket and checkout don't twitch.
- **Keep it short:** under about 350 ms for routine changes. Longer is allowed only for celebrations.
- **Respect reduced motion.** Under `prefers-reduced-motion`, everything is skipped.

## Code and polish
- Every control has focus, active and disabled states. Nothing depends on hover.
- Animate transform and opacity, not width, height or layout.
- Toasts sit at the top, one at a time, so they never cover a button. A save is confirmed on the button that was pressed. Deleting a reward or a goal offers Undo.
- Show counts, such as 5 of 6, instead of percentages. No bar until a skill has three tries.
- Use custom toasts, dialogs and empty states. Never use `alert()` or `confirm()`.
- Real meta description, favicon and Open Graph tags. No boilerplate titles.
- Escape all user text before rendering.

## How to check a change
1. Search for emojis, em dashes, `letter-spacing` paired with `uppercase`, and `linear-gradient` or `radial-gradient`.
2. Look at it at phone width in Midnight. Ask whether each glow, gradient or animation marks a state or moment. If it doesn't, remove it.
3. Read every new string out loud. If it sounds like a slogan or a press release, rewrite it.

Sources: [Fountain Institute, 7 signs a UI has been vibe coded](https://www.thefountaininstitute.com/blog/signs-vibe-coded-ui), [Utsubo, 12 "built with AI" signals](https://www.utsubo.com/blog/built-with-ai-trust-signals-2026), [Anti AI slop ban list](https://github.com/Laith0003/ux-skill/wiki/Anti-AI-slop-ban-list), [Pangram, signs of AI writing](https://www.pangram.com/signs-of-ai-writing), [Netcraft, emojis as an AI indicator](https://netcraft.com/blog/excessive-emojis-as-an-ai-indicator).

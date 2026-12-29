# Avoid the "built with AI" look

This is a standing rule for Myneball. Check every change against this list before it ships.

## Visual design
- **No emojis** anywhere in the UI or content. Use the app's own line-icon set, one consistent style and stroke.
- **One idea for colour.** In Midnight: violet marks interaction and selection, gold marks stars, rewards and earned things. Cyan and magenta only show up for a moment inside a glitch. Don't add a third accent.
- **Glow means state.** Neon glow is only for something selected, active, earned or just won, such as a chosen option, the active tab, PIN dots, earned medals or the star count. No glow on every card, heading, body text or container.
- **No decorative gradients.** The one page background that fades is on the welcome page (see The welcome page, below). No aurora or radial page backgrounds, no purple-to-indigo washes, and no gradient text. Surfaces are flat colour fields. The only shading left is on physical objects: the medal, and the players, balls, floor and props in the welcome header scene.
- **No decorative textures**, such as scanlines, noise or glassmorphism, unless they carry meaning.
- **Don't box everything.** Avoid cards inside cards, and don't put every block in a bordered tile. Group with spacing and headings.
- **No rows of identical cards.** Stats sit in one scoreboard strip with one figure leading, not three equal tiles.
- **Drawings explain, they don't decorate.** Every goal is played by drawn players on the chalkboard, seen from the side line. White lines are the set-up and gold is the part the goal asks for. A new goal needs a short name and a plan in `DRAW` in `index.html`, or a script in `ACTS` when it is about the body, such as how to stand or catch. So does each harder step of a goal, as `id_2` and `id_3`.
- **The kid is the player.** Each kid makes their own on My player: hair type and colour, eye type and colour, and skin colour, listed in `LOOKS`. Any choice goes with any other. Hair types sit in one mixed list, never sorted or labelled as for boys or for girls. Every kid has the same body, and only grown-ups are taller. A body is one continuous shape with one outline and no seams at the joints. The shirt number is on the back, so it shows when a player turns round. The other team always wears the opposite of the player's shirt. Never swap in stock or generated characters. My player is a mirror: the face or the shirt with their name on it, large and standing still, with the choices in trays under it. Every choice is kept as it is made and Undo takes it back, so it has no Save or Cancel. The colour wheel sits behind the last dot, never first.
- **Bodies face where they are going.** Someone running, passing or catching turns towards it, and someone sliding sideways faces us with their feet stepping apart. Arms and legs sit at their own depth, so nothing crosses the body from the wrong side. The kid's own passes and runs are drawn coming towards us where that is possible, so their face shows. Basketball players wear sleeveless vests and football players wear short sleeves. A basketball is always orange with dark seams, and a football is white.
- **One pale surface.** The open sticker page in My season is pale, because it is a printed page.
- **Words somebody said get the violet field.** A grown-up's message sits in one solid violet shape with a tail, large on the player's home until they say thanks, then small with that session in My season. The player's own promise uses the same shape: large when they make it, then small on the grown-up's page. So do the words a grown-up can shout, right after a warm-up. Don't use the shape for anything the app itself says, and don't add a figure to say the words.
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
- **Motion responds to something.** It plays on a screen change, a card swipe, a reward, a level-up or a button press. Nothing animates on a loop with no reason. No fade-up on scroll, and no glitch when a screen or onboarding card loads. The welcome header is a 3D pitch or court, at the owner's request (see The welcome page, below). Headers also twitch on their own at the owner's request: in Midnight, one header that is fully on screen glitches every 6 to 15 seconds. The For your kid and For you headings on the welcome page don't. This never happens under reduced motion or in a hidden tab. Play animations are there to explain a move or a goal. Don't use one to decorate a screen.
- **The welcome page.** The owner asked for it to feel premium and animated in both sports. It also has to stay simple: each section makes one point (try it, what's different, for your kid, for parents, price). Don't repeat a point in a second section. Claims about what's different must be true of the app today, and never name or describe other apps. Its motion has these parts, and nothing else on the page moves by itself.
  - **The header scene** (`SCENE` in `index.html`) is a real 3D pitch or court. The floodlights come on once, then the ball is shot and rolls or bounces back. It shoots again when tapped, when the sport is switched, and 9 seconds after the last shot while the header is on screen. It is filmed like a broadcast. The camera opens close on the ball and pulls back, follows each shot, and time slows as the ball reaches the net. The crowd jumps and three gold stars come out of the net on every score, because a score is a reward. The ball passes in front of the headline in the air. In football it can be dragged to aim. On a laptop the court reflects the hoop. The gold line is the path of the shot, the same gold the chalkboard uses. Switching sport lowers one goal, raises the other and repaints the floor and ball. It is drawn in WebGL with no library, only while something is moving, and it stops off screen and in a hidden tab. Without WebGL the flat pitch lines show instead.
  - **Leo's card** only moves when it is used. One goal is open at a time. An answer sends its stars up to the count, fills the bar and opens the next goal, and the foil light crosses the card if Leo goes up a level. It scores exactly like the app, bonus included.
  - **One set of values.** The page's sizes, text colours, text width, panels and corners are set once on `.wroot` in `index.html`. Barlow Condensed comes in four sizes and Barlow in three. Under each breakpoint a role keeps one size, so every section heading matches and so does every paragraph. Nothing on the page has its own background except Leo's card, the goal drawing and the Myneball line, and those three share their corners. Use the existing values before adding one.
  - **The Myneball line** ("I saw you...") sits in one solid violet speech bubble, the only filled block on the page that isn't a button. What a parent usually says stays small and struck through above it. Parents on this page were there and watched. Never write a line that suggests they missed the training or the match.
  - **Below Leo's card only one thing moves**, at the owner's request: the goal in For you. It plays once when it first comes into view, and once more when an age or another goal is tapped. It has to stay simple, so only moves with one or two people in them are shown there. For your kid stands still.
  - The light and shade on the ball, the floor and the medals are allowed because they are objects. The header still fades into the page at the bottom through a mask, which removes an edge. At the owner's request, the page behind it also runs from violet at the top of the screen to black at the bottom, and stays in place while the page scrolls. It belongs to the welcome page only. Don't add other gradients.
  - Under reduced motion the header is one still frame, and the stars change without flying.
- **The 404 page** uses the welcome header's 3D scene and its page background, at the owner's request. The first shot goes over the bar or the backboard, someone in the stands throws the ball back, and then nothing moves until a tap. A tap scores. A miss leaves a white line, because gold is for what went in.
- **Motion that answers a touch.** When an account has more than one player, home follows a sideways swipe, the next player's name shows at the edge, and the screen slides to them. A swapped goal card flies off and a new one is dealt. On the chalkboard, a tap anywhere on the drawing, Show the move and the 1, 2 and 3 tabs play the goal once, then stop: the players run, pass and shoot, and the lines draw themselves behind the ball. After a goal or a basket the player celebrates, in one of four ways. A check-in answer plays only the key moment and turns to the next goal. A move lasts under five seconds, because the movement is the instruction. The Season Ticket stub tears off when Continue to checkout is pressed. The My player sheet slides up from the bottom when the player taps their shirt, and slides away when closed. Opening the warm-ups on home fades them in under each goal. A single foil light crosses a new player's card once, when onboarding finishes. After check-in the three moves run together as one, the stars count up, the level bar fills and the level ladder slides up one rung. New stickers land on their album page one after another, only when the album is opened from a check-in. Under reduced motion none of them animate.
- **Movement keeps your place.** Screens slide in from the side their tab sits on, or from below when they are a step further in. The pill behind a chosen tab slides to the new tab. The goal card picked on the plan screen grows into the board on home. Bars and star counts start from the value the player last saw, so new stars are seen arriving. On check-in the answer's ball flies up to its goal number and its stars rise beside it.
- **Three speeds, one curve.** Routine changes take .12s (a press or a tick), .22s (something appears) or .32s (something travels), on `EASE`. Celebrations may take longer.
- **Things follow the finger.** The board on home swipes between the three goals, and the hand of cards swipes through its cards. Each springs back if the swipe is too short, and each has a button or tab that does the same.
- **Things make room.** When a row is added, removed or unfolded, whatever is below glides to its new place. Nothing below a change may jump.
- **One highlight.** A single choice (session type, sport, sign up or sign in) is marked by one shape that moves to the new choice. A new tick draws itself. A price or a total rolls from the old number to the new one.
- **The tab bar steps aside** while someone reads down a page on a phone, and returns on the first scroll up. The grown-ups tabs stay at the top.
- **Waiting shows a pass.** While the app waits for sign-in or payment, a small ball goes back and forth between two rings on the button that was pressed. It stops when the wait ends.
- **Album stickers replay their move once when tapped**, and an earned medal turns over to show its date.
- **Presses are plain.** A button sinks slightly and comes back. It never glitches. Phones that support it give a short buzz when goals are set, an answer is picked, a warm-up is counted, a medal is turned or a PIN is wrong.
- **Grown-up screens hold still.** Headers in the grown-ups area, the PIN, the Season Ticket and checkout don't twitch.
- **Keep it short:** under about 350 ms for routine changes. Longer is allowed only for celebrations.
- **Respect reduced motion.** Under `prefers-reduced-motion`, everything is skipped.

## Code and polish
- Every control has focus, active and disabled states. Nothing depends on hover.
- Animate transform and opacity, not width, height or layout.
- A form problem is shown under the field it belongs to, which gets the focus. Not in a toast.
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

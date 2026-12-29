# Myneball: MVP product scope

## Problem
Kids aged 5 to 12 at local clubs often get little individual coaching or feedback. They lack clear, small things to work on, and parents (who usually aren't coaches) don't know how to help or whether their kid is improving.

## Users
- **Young player (5 to 12):** wants to feel good, have fun, and see they're getting better. Can't read much at 5 to 7, so the UI must be big, visual and emoji-led.
- **Parent / tutor:** wants structure, reassurance and a simple way to encourage. Sets the session up with the kid and confirms what happened.

## Core loop
1. **Before a session:** pick Training, Game or Tournament. The app suggests 3 bite-sized goals matched to the kid's age band (5-7, 8-10, 11-12). The kid can swap a goal they don't like.
2. **During:** goals are short enough to remember ("Call for the ball once by shouting the name of your teammate").
3. **After:** kid and parent check in on each goal: Did it / Almost / Not yet, and how it felt. Stars are earned for effort too, never only for success.
4. **Rewards:** stars, level-ups with football titles, badges, a streak, a celebration screen, and real-life rewards the parent sets ("50 stars = pick dinner").
5. **Parent area (PIN):** the player's week (what went well, a message about it, one thing to ask on the way home), a skill grid, session history, manage rewards. The player sees the message full screen, says thanks, and keeps it in My season.

## MVP features
- Player profiles (several kids per device). A grown-up types a name onto a shirt, picks an age and a sport, and hands over the phone. The kid makes the face and goes straight on to the first three goals. Position and focus skills are in Settings, and the first reward is offered on the week page
- Goal library of ~70 goals per sport across 6 skills: Passing, Dribbling, Shooting, Defending, Teamwork, Mindset
- 6 football goals for goalkeepers, only used when the player says they are in goal that day. They count as Defending
- Harder steps on 30 of the goals, each with its own warm-up (`STEPS` in `index.html`). Two "Did it" answers bring the next step, two "Not yet" in a row bring back the one before. The step is worked out from past check-ins, so a goal id must never be reused or removed
- Session planner with 3 age-matched goals + swap
- Post-session check-in with stars
- Levels, badges, streak, celebration animation
- Parent rewards with progress bars and "claim"
- Parent dashboard: skill bars, history, notes, PIN lock
- Works offline in the browser; data kept on the device (localStorage)

## Out of scope for MVP
Accounts and cloud sync, coach/club features, video, push notifications, native app.

## Open questions
1. Parent on same device vs separate logins with sync (decision card in thread; building same-device by default).
2. Language: building in English first; Portuguese can be added.
3. Hosting: Prototypes Lab on GitHub Pages, once Nuno approves.
4. Should goals ever come from a real coach (custom goals)? MVP lets parents add their own.

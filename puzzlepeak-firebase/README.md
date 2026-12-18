# Puzzle Peak Logic Quest: Firebase version

A static site (no build step). Works the same way your forest study room is hosted.

## Quick start (demo mode, no Firebase)
Open index.html through any static server. With `firebase-config.js` left as `null`, everything works but data stays in this browser.
To try the tutor view: open `index.html#tutor` in one tab, press "Sign in" (demo), copy the room code. In a second tab open `index.html?room=CODE`.

## Turn on Firebase
1. Firebase console > your project (you can reuse the study-room project) > Authentication > Sign-in method: enable **Anonymous** and **Google**.
2. Authentication > Settings > Authorized domains: add your Netlify domain.
3. Project settings > Your apps > add a Web app, copy the config into `firebase-config.js`.
4. Firestore > Rules: paste the blocks from `firestore.rules` inside your existing `match /databases/{database}/documents { ... }`. They only touch `lq_*` collections.
5. Deploy this folder to Netlify (drag and drop works).

## How it works
- **You create the students.** Open `/#tutor`, sign in with Google once, type a name under "Students" and press Add. Each student is one account: their stars, gems and points are saved under that name.
- **Students never sign in.** They open the invite link (`?room=CODE`) and tap their name, or you copy their own link (`?room=CODE&s=name`) from the dashboard so it opens straight onto their account.
- **Control together.** Select a student and press "Join their screen". You and the student are then on the same screen: either of you can drag, click, check, ask for hints or move around the map, and the other sees it within about a second. A banner at the top shows you are in tutor mode; "Back to dashboard" leaves.
- Data: `lq_rooms/{code}/players/{student}` (progress), `/live/{student}` (the shared screen), `/notes/{student}` (your messages).
- Writes stay low: progress saves when a puzzle is solved; the shared screen writes only when someone changes something (debounced about 0.3 s). No heartbeat timer, so "Online" means active in the last 3 minutes.
- The rules in `firestore.rules` did not change for this feature.

## Notes
- Room codes are random 6-character codes; anyone with the code can join the room, so share the link only with your students.
- Firebase free tier: with a handful of students this is far under the daily limits.

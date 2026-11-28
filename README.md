# Barista Quest

A barista training app built for a coffee trike in Fez, Morocco. It runs entirely in the
browser, works offline, and installs on a phone like a normal app.

Bilingual: **English and Moroccan Arabic (Darija)**, with full right-to-left support.

---

## What it does

| Tab | What's in it |
|---|---|
| **Today** | A 28-day training program, one mission a day. Streak, XP, 9 levels, 9 badges. |
| **Learn** | 7 lessons: the espresso triangle, taming a cheap grinder, dialling in by taste, milk texture, latte art, speed on the trike, maintenance. Plus a quick-reference card for mid-service. |
| **Brew** | A shot coach — enter dose, yield, time and taste, and it tells you exactly what to change. And a steam timer that signals each phase by sound. |
| **Art** | A 5-level latte-art ladder (blob → monk's head → heart → rosetta → tulip), unlocked by landing 5 of each. Plus a photo gallery with first-vs-latest comparison. |
| **Menu** | Three parts. **Drinks**: 55 recipes with names in English, French and Darija, an animated build, build steps and a note on why it sells, plus seasonal menus. **Costs**: your ingredient prices, the cost of every drink, a suggested price and the profit. **Board**: a printable price board in the language you pick at print time. |

### The shot coach

Enter what you measured and how it tasted. The logic is the standard extraction decision tree:

- **Sour** → under-extracted → grind finer
- **Bitter** → over-extracted → grind coarser
- Fast *and* sour, or slow *and* bitter, is a stronger signal, so it tells you to move two steps instead of one
- Sweet, 25–30 seconds, ratio between 1:1.8 and 1:2.3 → it tells you to stop touching the grinder

### The steam timer

Plays a different tone at each phase change, so you can steam by ear instead of watching
the screen:

- **Stretch** (adding air) — rising two-tone
- **Spin** (folding air in) — low rumble
- **Stop** (60–65 °C) — three descending tones

Times differ per drink: cappuccino stretches 5 s, latte 3 s, flat white 2 s.

### Animations

All drawn in code — no video files, works offline.

- **Pour trainer** (Art tab): a side view of the jug and a top view of the cup, moving
  through tilt → pour high → **the drop** → draw → cut. Slow motion, step-through and
  replay, for all five patterns.
- **Drink builds**: every drink fills layer by layer in time with its steps.
- **Confetti** on a level up or a new badge.

### Video

Three ways, per drink: attach your own filmed clip (kept in IndexedDB, 8 MB limit), save a
YouTube or Instagram link, or rely on the built-in animation. Links open in a new tab, which
works everywhere; embedded players do not work inside the Claude sandbox.

### Photos

Tap the camera button, take a picture of the cup, tag it with what you made and whether
you landed it. The gallery automatically shows **first vs latest** of whichever pattern
you've photographed most, so you can see a month of progress side by side.

---

## Two ways to use it

**As a web app** — https://kamouakka-cpu.github.io/barista-quest/ — installs to the home
screen and works offline through the service worker.

**As an Android APK** — every push to `main` builds a signed `BaristaQuest.apk` into
[Releases](../../releases) via GitHub Actions. The APK bundles the same web app, so there is
only one copy to edit: the workflow copies the root files into `app/src/main/assets/` at
build time (that folder is generated, never committed).

Inside the APK the page is served over `https://appassets.androidplatform.net/` rather than
`file://`. A `file://` page has an opaque origin where IndexedDB — which holds the photos and
video clips — is unreliable; a real https origin behaves like a browser. The APK also adds a
camera option to the photo picker, which a plain WebView does not offer, and writes the
Settings backup into the phone's Downloads folder.

### The daily reminder

APK only. One notification a day at a time you choose, carrying that day's mission
("Day 12 — Kill the hiss"). The page passes the text to the native side whenever it opens or
you finish a day, so the notification always matches where you are in the 28 days.

A web page cannot wake a phone at a set time without a push server, so in the browser the
reminder controls stay hidden rather than pretending to work.

Android has no repeating exact alarm that survives Doze, so `Reminder` keeps one alarm for
the next occurrence and sets the following one when it fires. `BootReceiver` re-arms it after
a restart, an app update or a clock change, because alarms do not survive those.

**They are separate installs with separate storage.** Photos taken in the APK do not appear
in the website version and vice versa. Pick one and stay with it.

### The signing key

`app/baristaquest.keystore` is committed on purpose, and this repository is public, so treat
that key as public. It exists only so one sideloaded app can be updated in place; Android
refuses an update signed by a different key. Never reuse it for Play Store or another app.
To make it private instead, move the keystore and its password into GitHub Secrets and have
the workflow write the file before the build.

## Running it

It is a static site. No build step, no dependencies, no server code.

```bash
git clone https://github.com/<your-username>/barista-quest.git
cd barista-quest
python3 -m http.server 8000
# open http://localhost:8000
```

### Publishing on GitHub Pages

1. Push this repo to GitHub.
2. **Settings → Pages → Source: Deploy from a branch → `main` / `(root)` → Save.**
3. After a minute it is live at `https://<your-username>.github.io/barista-quest/`.
4. Open that link on your phone and choose **Add to home screen** (or tap Install in the
   app's own settings). After the first load it works with no data connection.

GitHub Pages serves over HTTPS, which the service worker and the camera both require.

---

## Project layout

```
index.html            markup and the five tab panels
manifest.json         PWA manifest — name, icons, standalone display
sw.js                 service worker: caches the app shell for offline use
css/app.css           all styling, including right-to-left rules
js/i18n.js            UI strings (en + ar), level names, badges
js/data-core.js       lessons, 28-day program, art ladder, seasons, reference card
js/data-drinks.js     the 55 drinks
js/anim.js            pour trainer, drink build animation, confetti
js/app.js             all logic: state, XP, coach, timer, photos, video, sound, rendering

app/src/main/java/com/kamal/baristaquest/
  MainActivity.java   the WebView, asset serving, file/camera picker, downloads
  Bridge.java         what the page can call, as window.BQNative
  Reminder.java       the daily notification and its alarm
  AlarmReceiver.java  fires it, then arms tomorrow's
  BootReceiver.java   re-arms after restart, update or clock change

A streak counts consecutive days: completing a day only extends it if the previous
completed day was yesterday, and it resets to 0 when the app is opened after a gap.
The steam timer reads the wall clock rather than counting ticks, so a backgrounded or
throttled tab cannot make it run slow.
icons/                app icons
```

## How the data is shaped

Every piece of content is an object with both languages:

```js
{ en: 'Grind one step finer.', ar: 'اطحن درجة أرق.' }
```

`tx(obj)` returns the string for the current language, so **adding content means adding
both keys**. To add a drink, append one entry to `DRINKS_DB` in `js/data-drinks.js`:

```js
{
  g: ['Moroccan','Milk'],            // which filter chips it appears under
  en: 'Nous nous', fr: 'Moitié-moitié', ar: 'نص نص', tr: 'nuṣ-nuṣ',
  cup:   { en: 'Glass · 120 ml', ar: 'كاس · ١٢٠ مل' },
  lay:   [ {h:.45,c:COF}, {h:.4,c:MLK}, {h:.12,c:FOAM} ],   // layer diagram, bottom first
  build: [ { en: '...', ar: '...' } ],
  note:  { en: '...', ar: '...' }
}
```

`lay` heights are fractions of the glass and should add up to no more than 1.

## Storage

Everything is local to the device. Nothing is uploaded and there is no account.

- **Progress** (XP, streak, day, shot log, art counts) → `localStorage`
- **Photos** → `IndexedDB` (`bq_photos`), resized to 760 px, JPEG quality 0.72
- **Video clips** → `IndexedDB` (`bq_videos`)

**Settings → Backup** exports everything, photos included, to a single JSON file, and
restores from one. Use it before clearing your browser.

Two people using the app each keep their own progress and their own photos. Clearing the
browser's site data erases both, so treat the photos as temporary until an export feature
exists.

## Changing the app

After editing any file, **bump `CACHE` in `sw.js`** (`barista-quest-v3` → `-v4`).
Otherwise phones that already installed the web app keep serving the old cached version.
The APK does not use the service worker, so it picks changes up on the next build.

## What only works on GitHub Pages

The Claude artifact sandbox blocks two things this app uses. Same code, it just degrades:

| Feature | GitHub Pages | Claude artifact |
|---|---|---|
| Saving a backup file | Downloads | Tells you to use the GitHub version |
| Service worker / offline | Works | Not registered |

## Browser support

Modern mobile browsers. The install prompt is Chrome/Edge on Android; on iOS use Safari's
**Share → Add to Home Screen**. Sound uses the Web Audio API and starts after the first
tap, which is a browser requirement, not a bug.

## Licence

MIT — see [LICENSE](LICENSE).

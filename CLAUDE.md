# Folio

A personal Reddit reader for Android, tuned for the Galaxy S26 Ultra. Since build 8 it wears the owner's "bento" look (cream, outlined pastel cards, mascot cup, bottom bar Feeds / Discover / Bookmarks / Nook). No ads, no tracking, no Popular, no suggestions. Owner: SirBigSad. Built from the design spec "Folio — Personal Reddit Reader (Galaxy S26 Ultra)" and its three-phone mockup.

## How the owner works

- They use a phone, not a computer. Plain words; explain any jargon in one line.
- Pushing to `main` is the release. GitHub Actions builds the APK and posts it under Releases as `Folio.apk` ("Folio build N"). After a push, confirm the run finished and say so.
- Say plainly what was and was not tested. Nothing has been tried on a real phone yet.
- They like depth: when asked for ideas, give a list to pick from, then build everything picked.

## Why it is not Kotlin/Compose

The spec names Kotlin, Compose, Room, Hilt and Media3. Folio is instead built like the owner's other apps (Small Town): plain JavaScript screens in an Android WebView, with a thin Java shell. Reason: the cloud sessions cannot compile or test Android code (no Android SDK; Google's download host is blocked), but can test web screens fully with Playwright. Each spec feature is matched in the web layer; the Java shell does what the web cannot (network without CORS, Keystore secrets, back gesture, file pickers, Custom Tabs). A Compose rewrite is possible later if the owner asks.

## Layout

No npm and no build step for the web part. Every file attaches to the global `F`.

| File | What it holds |
| --- | --- |
| `src/reddit.js` | `F.R`: pure. Addresses, Reddit JSON to posts (`R.post`, `R.media`: image, gallery, video, gif, link, self) and comment trees (`R.thread`, `R.nestMore`), mute filters (`R.compileFilters`), link routing, words (`R.ago`, `R.num`) |
| `src/net.js` | `F.NET`: token bucket (guest 12/min, signed-in 90/min), foreground before background, Reddit's rate headers, 429 backoff, ETag/304, in-memory TTL (feed 5 min, about 15 min), offline copy of the last 60 answers |
| `src/store.js` | `F.NAT` (bridge to Java, with browser fallbacks), `F.ST` (storage), `F.ME` (communities, multis, filters, saved and notes, read marks, settings, the `folio_backup_v1` file), `F.AUTH` (optional sign-in with the owner's own Reddit app id) |
| `src/reader.js` | `F.RD`: whitelist HTML cleaner for Reddit text, and Reader mode's article extraction |
| `src/ink.js` | `F.INK`: S Pen ink. Strokes on the saved entry `s.ink` ({ a: anchor 'r:b3' / 't:c-<id>' / 't:post' / '*:root', c, h, w, sw, p: [[x/width, y/width]] }), drawn into `svg.inkl` on each `[data-ink]` anchor; drawing mode `INK.on` (pen draws, finger scrolls unless `set.inkFinger`, side button `buttons & 2/32` erases); `INK.pad` the handwriting pad for margin notes (`mark.ink`) |
| `src/ui.js` | `F.UI`: every screen as HTML strings. Lists of posts go through `U.bento` (cards `b-wide` with a picture, `b-half` in pairs, `b-ill` with a drawing from `U.art`; tones `t-peach/mint/sky/butter/coral/lav`) |
| `src/app.js` | `F.APP`: tabs, pushed pages, sheets, viewer, the `ACT` map of every tap, gestures (fold swipe, long press, S Pen hover, pinch), back and predictive back |
| `src/style.css` (the Bento look of build 8 is the last section and overrides the earlier rules; outlines `--edge`, drop edge `--lift`) | The three themes (`html.linen/sepia/ink`; `--bg` page, `--card` lighter cards, as in the mockup) and the pastel pills (coral, mint, sky, butter, lav: light `--x`, row `--x-mid`, chosen `--x-pop`); Reader cards, underlines `.hl`, margin notes `.margin` in Caveat (`src/fonts/caveat-latin.woff2`, OFL, copied to assets by build.yml) |
| `android/java/MainActivity.java` | WebView at `https://folio.app`, the `Native` bridge: `fetch`, `get/put/del`, `haptic`, `openUrl` (Custom Tabs), `share`, `wifi`, `online`, `bars`, `canBack`, `secretGet/secretPut` (AES-GCM, Keystore), `saveFile/openFile`, `takeOAuth`, `setUser`; edge to edge insets; `folio://oauth-callback` |
| `tests/unit.js` | Logic tests in node (CI runs it) |
| `tests/shots.js` | Playwright at 412x891 with `tests/fake.js` (a pretend Reddit): every screen into `tests/shots/`, fails on page errors |

## Checks before every push

```
for f in src/*.js tests/*.js; do node --check "$f"; done
node tests/unit.js
node tests/shots.js     # then look at the pictures in tests/shots/
```

Java and manifest changes can only be compiled in CI. The keystore `android/release.p12` is the owner's shared one (same as Small Town); do not replace it or updates stop installing.

## Reddit access

Guest mode reads public `.json` pages with no account, through `RedditPipe.java`: a hidden WebView that opens reddit.com (passing Reddit's browser check) and fetches from inside it, same-origin. Reddit sent a JS check page to plain HTTP requests (build 2 on the phone). `Native.showReddit` shows that page when Reddit wants a person. Routes, tried in order by `A.getList` (app.js) and remembered for 30 minutes in `A.mode`: data (`.json`), the normal page, then RSS (`R.atom`; 404 from rss.reddit.com since December 2026) (`RD.shreddit` / `RD.shredditThread` in reader.js read the `shreddit-post` and `shreddit-comment` tags; the next page comes from the `faceplate-partial` more-posts link). RedditPipe runs one job at a time; a normal page is opened by navigation (`loadUrl`, so Reddit's check script can run and reload), watched until `shreddit-post` (or `shreddit-comment` on threads) appears, then sent without scripts and styles; an in-page `fetch` of a page got Reddit's check page instead (build 5 on the phone). On the owner's phone (build 4) the browser check passed but `.json` and `.rss` were still refused. `Native.pipeReport` gives what the hidden browser found; Check connection shows it. `tests/fake.js` serves the normal page when `localStorage.fakehtml` is set. Signing in needs the owner's own Reddit "installed app" id with redirect `folio://oauth-callback`; Reddit now asks new apps to request API access. There is no shared key and no server.

Only the owner's communities: `A.load` drops any post whose community is not in the feed's list (`fd.foreign` counts them). If more came from elsewhere than from the list (Reddit's normal page for `/r/a+b+c` can be another feed), the feed switches to `fd.split`: each community's own page, four per round, mixed in turn, remembered 30 minutes in `A.splitUntil`. Test with `localStorage.fakeforeign`.

Threads in guest mode come from Old Reddit first (`RD.oldThread`, `old.reddit.com/.../comments/id/?limit=500`, opened by navigation in RedditPipe like the normal pages). In RedditPipe's `watchPage` the Old Reddit page has its "load more comments" links (`.morechildren a`) pressed and its "continue this thread" links (`.deepthread a`, at most 12, or 40 with `#folio-more`) fetched and spliced in, until the comment count holds for 5 ticks. Then the newer page (`RD.shredditThread`, scrolled and "more" tapped by `watchPage`).

Reader marks: `ME.addMark(id, block, words, note, ink)` on the saved entry's `marks`; Reader draws one card per block (`RD.blocks`), app.js `underline()` puts the underlines back on the words.

## Not built yet (from the spec)

- Google Drive appdata sync (needs a Google Cloud OAuth client); local file backup is built.
- Samsung Keyboard SDK binding: handwriting works through the normal keyboard in the note box.
- Full-text search uses a simple word match over saved posts and notes, not SQLite FTS5.

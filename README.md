# Keelo Chess: landing page (draft, version 3)

One page in English and Hebrew for Keelo Chess: the chess clock with a camera, and the app, that broadcast and
record over-the-board games and run tournaments. Plain HTML, CSS and JavaScript, built into a single
self-contained file.

**Status: a draft for review, 2 December 2026. Not published. Its buttons are not wired (they show a short
notice), and the page carries `noindex`.** Players, ratings, results and player photos in it are demo data.

## Open it

`dist/index.html` is the built page. Open it in a browser. It makes no network requests.

## Build it

```
npm install          # three font packages: Frank Ruhl Libre, Heebo, JetBrains Mono
python3 build.py     # writes dist/index.html (about 1.7 MB: fonts, pictures and scripts inlined)
```

`build.py` inlines every style sheet and script named in `src/index.html`, every picture referred to as
`../media/<name>.webp`, the fonts, and the player photos in `media/players/`. A picture mentioned twice is embedded
twice, so refer to each one once.

## What is on the page

| Section | What it shows |
|---|---|
| Hero | A game on a park table. Every move travels from the board to the clock's camera to the app on a phone; a meter on the board's side shows who is winning; the moves of the game run along the bottom. |
| Community | Keelo's statement, the two store links with their ratings, three numbers, and a hall of fame: 16 faces above a video stage. On a phone a tap turns the board into the video player. |
| With Keelo I can | Four cards: find my people, stream my games, play on a smart clock, run a smart chess club. |
| How it works | One grid of six tiles: where the camera stands, how it reads the board (on a real camera frame), the game in the app, the game record with its analysis, the clock, the organiser's screen. |
| The hall | A live tournament screen: eight boards, each with the camera's picture beside the digital board, pairings and standings. |
| What players say | The store ratings, and quote cards that are empty until real quotes arrive. Six photos. |
| Close | The call to action, on the same park table. |

## What is real and what is demo data

| On the page | Where it comes from |
|---|---|
| 854 players, 5 clubs, 50 tournaments | Keelo, 2 December 2026 (`src/facts.js`) |
| Presale: $60 | Keelo, 2 December 2026 (`src/facts.js`) |
| App Store 5.0 from 18 ratings; Google Play 4.7 from 11 reviews | The two store pages, read on 2 December 2026 (`src/facts.js`) |
| The photos, the camera frame, the camera picture in the phone, the clock render | Keelo's own pictures |
| The grid, the piece boxes and the position on the camera frame | Measured by hand on that frame (`src/detect-data.js`); the markings are a drawing of the steps |
| The 24 players, their ratings, results and portraits | Invented for the draft (`src/players.js`, `media/players/`); the portraits are generated |
| The hero game | A demo game; its finish was first played in Paris in 1858. Evaluations: Stockfish 16, depth 20 (`src/evals.js`) |
| The camera pictures in the hall | Drawings, until real boards are connected |
| The park behind the table | A painting made in code (`tools/pano.py`), a stand-in for a photograph |
| Google reviews score | Not found; shown as a marked blank |
| Quotes | None yet: every card is a marked empty slot |

## What the page needs before it can go live

1. The link for **Order now** and the link for **Book a demo** (and where **Log in** goes).
2. What "1 April" on the presale line stands for (the page shows the date without a label), and the terms.
3. **Live numbers.** Set `liveStatsUrl` in `src/facts.js` to an address that answers with
   `{ "players": 854, "clubs": 5, "tournaments": 50 }`. While it is `null` the page shows the numbers in the file
   and makes no request.
4. **Real quotes**, approved by the people quoted: add them to `K.QUOTES` at the top of `src/voices.js` as
   `{ role, name, text, stars, source }`.
5. The **Google reviews** score and its link (`google` in `src/facts.js`).
6. The **hall of fame**: the real players, their consent, and their videos.
7. Consent for the event photos, and a word from Keelo that the four steps in "the camera reads the board"
   describe its camera fairly.
8. The Hebrew, read by a native reader before it goes out.

## Tests

```
npm install -D playwright       # already listed in package.json
npx playwright install chromium # or set CHROME to a Chrome you have
node tests/check.mjs dist/index.html --links apple.com,google.com --strip "Draft for Keelo Chess by Halom"
node tests/play.mjs             # the hero
node tests/play-sections.mjs    # community, With Keelo I can, quotes, the menu
node tests/play-how.mjs         # how it works
node tests/play-hall.mjs        # the hall
```

Run them one after another. On 2 December 2026 all passed in headless Chrome: 18 page checks, and 50, 46, 47
and 44 assertions. They have not been run in Safari or Firefox, or on a real phone.

## Layout

```
src/        index.html, the style sheets, the scripts (one per section), the strings in i18n.js
media/      the pictures, and players/ with the 24 demo portraits
tests/      the page checker and four play-throughs
tools/      pano.py (paints the park), prune_css.py (finds style rules nothing uses)
dist/       the built page
```

Site by Halom.

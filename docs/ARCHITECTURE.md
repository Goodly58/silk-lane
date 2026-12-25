# How Silk Lane is built

A static site: [Astro](https://astro.build) builds one HTML page per car, brand and guide article, and React adds the parts that react to the visitor.
There is no server and no tracking. Answers, saved cars and dealer quotes stay in the visitor's browser.

## Folders

| Folder | What is in it |
|---|---|
| `data/` | Facts, one JSON file per car and per brand, plus photos, market, news and fees. Unknown values are `null`, never guessed |
| `src/lib/` | Plain functions: scoring (`engine.ts`), ownership cost (`cost.ts`), price check (`market.ts`), formatting, picture addresses |
| `src/lib/data.ts` | Loads all of `data/` at build time. Only `.astro` files and API routes may import it |
| `src/stores/` | What the visitor chose (nanostores, kept in localStorage) and the car index the browser downloads once |
| `src/components/` | Pieces used on more than one page |
| `src/features/<page>/` | Everything that belongs to one page: its React islands and its CSS |
| `src/pages/` | Routes. Thin: get data, pass it on |
| `src/content/guide/` | Guide articles in Markdown |
| `src/tours/` | The voiced intro of each page |
| `public/photos`, `public/cut` | Photos and cut-outs as AVIF, each in a large and a small (`-s`) size |
| `tools/` | Scripts that add photos, line up the captions with the voice, draw the icons, check links and look for source pages that are gone |
| `tests/` | Vitest (scores, data, writing rules) and Playwright (pages, accessibility) |

## Ideas that hold it together

**Car colour.** Every colour comes from two numbers, `--h` and `--c`, measured from a car's paint (`src/styles/tokens.css`).
Add `class="paint"` and those two variables to any element and it gets its own full set of tints: `--ground`, `--floor`, `--soft`, `--surface`,
`--fill`, `--line`, `--ink`, `--ink-2`, `--accent`, `--on-accent`. Lightness is fixed per theme, so contrast is always the same. Never write a colour by hand.

**Cars stand on the ground.** Cut-outs keep their real size next to each other. `CarPic` picks the cut-out, falls back to the plain photo, and then to an outline drawn from the measurements.

**Same angles for every car.** Photos are labelled with one of ten angles (`src/lib/photos.ts`), always in the same order. The page names the angles we have no free photo of.

**Honest photos.** When a photo shows an older car, a sister model or another trim, its entry in `data/photos.json` says so in `shows`, and `note` says what is different. Both are written next to the picture. Photos of the car sold here come first.

**Only true side views stand on a scale.** The size drawing uses a side photo only when its height fits the car's real height within 10%. Otherwise it draws an outline from the measurements.

**One engine.** The same scoring code runs at build time, in the browser and in the tests. `tests/golden.json` holds results from the first version of the site.

**Say it in words.** Numbers come with a sentence about what they mean. "Not published" is written out.

**Nothing typed is lost.** `src/lib/early.ts` keeps what a visitor chooses before the page's code has arrived. `src/stores/safe.ts` keeps the visitor's choices in localStorage; when that is blocked, full or broken, the page works from memory. Only the theme and two small scripts that run before the first drawing read localStorage themselves.

**One search.** `src/lib/search.ts` finds cars and brands everywhere, in English and in Arabic letters.

**Trims.** A trim is the car's record with the trim's own figures laid over it (`overlay` in `engine.ts`). A figure that belongs to another trim is named in the trim's `unknown` list, so it is shown as not published instead of guessed.

## What GitHub does by itself

| Workflow | When | What |
|---|---|---|
| Publish | Every change to `main`, every pull request | Tests, build and links, then the browser tests in four parts at once. Only a `main` that passes everything goes online |
| Add a photo | When you run it | Runs `tools/photos/add_photo.py`, shows the cut-out and keeps the result on its own branch until you merge it |
| Check the sources | On the 3rd of each month | Lists source pages that are gone and photos that left Wikimedia Commons, on the page of the run. GitHub pauses this one after 60 days without a commit and sends an email first |

## Writing rules

Short sentences, everyday words, British spelling, sentence case. Prices as `AED 157,900`. No middle dots, no long dashes, no tiny capital labels, no emoji.
Say what is not known. A test fails if a middle dot or a long dash gets in.

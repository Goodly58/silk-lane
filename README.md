<div align="center">

<img src="public/icon-192.png" width="72" height="72" alt="">

# Silk Lane

**The Chinese car decider.** Find, compare and price-check the Chinese cars you can buy in the UAE.

[**Open the site**](https://goodly58.github.io/silk-lane/) &nbsp;&nbsp; [Buying guide](https://goodly58.github.io/silk-lane/guide/) &nbsp;&nbsp; [How the scores work](https://goodly58.github.io/silk-lane/scores/) &nbsp;&nbsp; [Report a wrong price](https://github.com/Goodly58/silk-lane/issues/new/choose)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/home-dark.webp">
  <img src="docs/pictures/home.webp" alt="The home page: a sentence with choices in it, and the cars that fit your budget" width="100%">
</picture>

</div>

More than forty Chinese brands sell cars in the UAE, and most buyers have heard of five. Silk Lane puts all of them in one place: 256 cars, 46 brands, prices in dirhams, and a straight answer about which one fits you.

It is free, nobody pays to be in it, and it collects nothing about you.

## What you can do with it

**Look at a car from every side.** Photos are sorted into the same angles for every car, with the car cut out of its background. The whole page takes the colour of its paint. Then come our verdict, every trim, the numbers in plain words, what it costs to own, and how it fits a parking space.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/car-dark.webp">
  <img src="docs/pictures/car.webp" alt="The page of the BYD Ti 7, with its trims, three quick answers and its photo angles" width="100%">
</picture>

| | |
|---|---|
| <img src="docs/pictures/find.webp" alt="Three cars on a podium with the reasons they won"> | <img src="docs/pictures/cars.webp" alt="The list of cars under AED 150,000 with five seats"> |
| **Find my car.** Eight quick questions. The cars move up and down while you answer, and you see why the winner won. | **All the cars.** Filter, sort by 20 figures, search by name, or switch to a table. |
| <img src="docs/pictures/compare.webp" alt="Three cars side by side from the same angle"> | <img src="docs/pictures/price-check.webp" alt="A dealer's quote placed on a scale between a great price and too high"> |
| **Compare.** Up to four cars side by side, from the same angle and at their real size. | **Price check.** Type what the dealer asks. We compare it with the list price and, for some brands, with nearly new ones on Dubizzle. |
| <img src="docs/pictures/costs.webp" alt="The cost of owning three cars, split into its parts"> | <img src="docs/pictures/brands.webp" alt="The brands and who owns them"> |
| **Running costs.** Lost value, insurance, charging or petrol, and servicing, for the distance you really drive. | **Brands.** Who owns each one, how many service centres it has here, and how likely it is to stay. |

**An intro on every page.** The first time you open a page, a 20-second film shows what it is for, with a voice and captions that light up word by word. You can skip it, slow it down, read it instead, or turn them all off.

<div align="center"><img src="docs/pictures/intro.webp" alt="The welcome film, without its sound" width="560"></div>

**Light, dark, and made for phones.**

<img src="docs/pictures/phones.webp" alt="Four pages on a phone, in light and dark" width="100%">

## Where the facts come from

- **Prices and trims** are read from dealers, brochures and UAE car sites, and each car page lists its sources. Prices without VAT get the 5% added, and the page says so.
- **Range** is our estimate for a UAE summer. Generous test cycles are brought back to one scale first, then the heat takes its share.
- **Scores** add up twelve points, from crash safety to resale value. You can change how much each one counts. [How it works](https://goodly58.github.io/silk-lane/scores/)
- **What we do not know** is written out as "not published". It is never guessed.

Prices change often. Always check with the dealer before you decide. Silk Lane is not linked to any maker or dealer.

Something wrong or missing? [Open an issue](https://github.com/Goodly58/silk-lane/issues/new/choose) with a link to where you read it.

## Run it yourself

You need Node 22.23.4 or newer.

```sh
npm install
npm run dev        # http://localhost:4321/silk-lane/
npm test           # scores, data and writing rules
npm run build      # the finished site, in dist/
npx playwright install chromium   # once, for the next line
npm run test:e2e   # every page in a real browser, with accessibility checks
```

Silk Lane is a static site made with [Astro](https://astro.build), [React](https://react.dev) and TypeScript. [GSAP](https://gsap.com) moves the films, [Radix](https://www.radix-ui.com) and [cmdk](https://cmdk.paco.me) run the menus and the search, and [PhotoSwipe](https://photoswipe.com) shows the photos full screen. There is no server and no tracking.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it is built, and [CONTRIBUTING.md](CONTRIBUTING.md) how to correct a fact, add a car or add a photo.

## Licence and credits

The code is under the [MIT licence](LICENSE). The photos are not: they belong to their photographers, who share them on Wikimedia Commons under free licences. See [CREDITS.md](CREDITS.md).

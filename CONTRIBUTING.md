# Helping out

Corrections are the most useful thing you can send. Prices and trims change every month, and one person cannot watch 256 cars.

## You found a wrong number or a missing car

[Open an issue](../../issues/new/choose) and add a link to where the right number is written. A dealer's page, a brochure or a UAE news report is best. You do not need to know any code.

## You want to change it yourself

1. Install [Node](https://nodejs.org) 22.23.4 or newer, then run `npm install`.
2. `npm run dev` opens the site on your computer and updates it while you edit.
3. Change the file. Each car has its own, for example `data/cars/jetour-t2.json`. Brands are in `data/brands/`, news in `data/news.json`, articles in `src/content/guide/`.
4. `npm test` checks the data, the scores and the wording. `npm run check` checks the code.
5. Open a pull request and say where the facts come from.

### Rules for facts

- If you cannot find a number, write `null`. Never guess. The site says "not published" by itself.
- Add the page you used to `sources`.
- Prices are in AED. `vat_incl` is `true` when the price includes the 5% tax, `false` when it does not, and `null` when the source does not say.
- Plug-in hybrids: `fuel_l100` is the figure with an empty battery. Brochures often print about 1 to 2 litres, which only holds for the first 100 km after a charge.
- Cars with three rows: `boot_l` is the space with the third row folded, `boot_l_third` with every seat in use.
- Ranges need their test cycle (`WLTP`, `CLTC`, `NEDC`), because the same car gets a very different number in each.

### Rules for photos

- Only photos you took yourself, or photos under CC0, CC BY or CC BY-SA. Anything that says NC or ND cannot be used, and neither can pictures from a carmaker's website.
- `data/photos.json` lists each photo with its author, licence, source page and angle. The angles are explained in [src/lib/photos.ts](src/lib/photos.ts).
- To add a photo from Wikimedia Commons, run `python tools/photos/add_photo.py byd-seal front34 "File:BYD Seal 001.jpg" --facing left`. It checks the licence, cuts the car out, makes the files and writes the credit. Set it up with `pip install -r tools/photos/requirements.txt`.
- If you can write to this repository, GitHub can do that for you: Actions, Add a photo, Run workflow. It shows you the cut-out before anything goes online.

### Rules for words

Write the way you would explain it to a friend who has never bought a Chinese car. Short sentences, everyday words. Say what is not known. No middle dots and no long dashes: a test looks for them.

## How it is put together

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains the folders and the few ideas everything is built on.

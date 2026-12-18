# Steven’s Night Market

A small static menu site for friends, served by GitHub Pages at
<https://stevey8.github.io/night-market/>. Plain HTML, CSS and JavaScript: no
framework, no build step. The page reads `dishes.json` and the three files in
`tools/` when it loads and builds every view from them.

| File | What it is |
| --- | --- |
| `index.html` | The page: cart, menu, gallery and request views |
| `styles.css` | All styling |
| `app.js` | Loads the JSON and renders everything; small copy lives at the top |
| `dishes.json` | Every dish: the single source of truth |
| `tools/bamboo.md` | Which dishes hang on the cart's bamboos, and in what order |
| `tools/bamboo-names.md` | Each dish's Chinese or Japanese name, as a table |
| `tools/toggle.md` | Which dishes are switched off |
| `images/` | Dish photos |
| `.nojekyll` | Tells GitHub Pages to serve the `.md` files as they are |

## Preview locally

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/index.html>. Opening the file directly
(`file://`) does not work, because the browser blocks loading the JSON that way.

## Add a dish

1. Add an entry to the `dishes` list in `dishes.json`:

   ```json
   {
     "id": "lu-rou-fan",
     "name": "Lu Rou Fan",
     "category": "rice",
     "cuisine": "taiwanese",
     "description": "Taiwanese braised pork over rice, rich and soy-glazed.",
     "tags": ["taiwanese", "signature", "pork"],
     "photos": ["images/lu-rou-fan-1.jpg"],
     "date": null
   }
   ```

   - `id`: a lowercase slug, unique. It is also the photo file prefix.
   - `category`: one of the ids in the top-level `categories` list (sets the
     order inside a cuisine).
   - `cuisine`: one of the ids in `cuisines` (sets the menu group), or `null`
     to put it under “More” at the end.
2. Add its id to `tools/bamboo.md` (under Prioritized or Not prioritized), to
   `tools/bamboo-names.md` (with its name, or blank), and to `tools/toggle.md`
   (under On, or Off to keep it hidden for now). A dish missing from
   `toggle.md` is shown.
3. Commit. The live site updates about a minute later.

## Photos

- Put them in `images/`, named `<id>-1.jpg`, `<id>-2.jpg` and so on.
- About 1600 px on the long side, under about 300 KB each.
- List them in the dish’s `photos`. The first one leads.
- A photo that is listed but missing simply doesn’t show. Until a dish has a
  photo that loads, the menu stays a single centred column.
- The gallery shows only what you list in the top-level `gallery`, in order:

  ```json
  "gallery": [
    { "src": "images/lu-rou-fan-1.jpg", "dish": "lu-rou-fan" }
  ]
  ```

## The tools/ files

Three short files, edited by hand (here, on github.com or in the GitHub mobile
app). Commit, and the live site follows about a minute later.

- **`tools/bamboo.md`**: the dishes under **On the bamboos** hang on the
  cart, read right to left: the first line hangs on the far right. Line order
  is what counts, not the numbers. Below that, the dishes that could go up:
  **Prioritized** first, then **Not prioritized** by cuisine. Only the On the
  bamboos list is read; the rest is there to keep everything in view.
- **`tools/bamboo-names.md`**: a table of each dish's Chinese or Japanese
  name. It's written down the dish's bamboo and shown beside the English name
  on the menu. Leave the cell blank (or `?`) if there isn't one; the bamboo
  then shows three boxes. Every row is read, whichever section it's in, so
  moving rows between sections is only for tidiness.
- **`tools/toggle.md`**: the dishes under **Off** are hidden on the site
  (menu, gallery, request form). Everything else is shown. **On** lists the
  rest by cuisine.

Each line or row starts with the dish id from `dishes.json`. A typo'd id is
skipped, with a warning in the browser console.

Showing or hiding a dish is independent of its bamboo: switching a dish off
doesn't take it off the cart or change whether it's prioritized. A hidden
dish's bamboo still hangs, but it doesn't link to the menu, since the dish
isn't there.

## Bamboos (the board on the cart)

- `bamboo_limit` at the top of `dishes.json` (7) caps how many show. Extra
  lines under On the bamboos are left off, so one too many never breaks the
  layout.
- A bamboo fits about 6 characters top to bottom.
- Bamboo names (on the bamboos and on the menu) are written in Yuji Mai, a Japanese brush font that lacks some
  Traditional Chinese characters (雞, for one: the congee uses 鶏). A missing
  character falls back to Noto Serif TC, so try new names in the Google Fonts
  preview first.
- Drinks never get a bamboo, even if listed.
- No English shows on the cart; each bamboo carries the dish's English name
  as hidden text for screen readers.

## Small copy

The intro line, footer line and section notes are blank for now. Fill them in
the `COPY` object at the top of `app.js`; an empty string shows nothing.

## Request form

The form posts to [Web3Forms](https://web3forms.com). Requests arrive by email.
The access key in `index.html` is public by design and can only send mail to the
account that owns it.

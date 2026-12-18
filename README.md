# Steven’s Night Market

A small static menu site for friends, served by GitHub Pages at
<https://stevey8.github.io/night-market/>. Plain HTML, CSS and JavaScript: no
framework, no build step. The page reads `dishes.json` and `settings.json`
when it loads and builds every view from them.

| File | What it is |
| --- | --- |
| `index.html` | The page: cart, menu, gallery and request views |
| `styles.css` | All styling |
| `app.js` | Loads the JSON and renders everything; small copy lives at the top |
| `dishes.json` | Every dish: the single source of truth |
| `settings.json` | Which dishes are shown, and which hang on the cart |
| `images/` | Dish photos |
| `tools/settings.html` | Hidden settings page for both of those |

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
     "name_alt": "滷肉飯",
     "category": "rice",
     "cuisine": "taiwanese",
     "description": "Taiwanese braised pork over rice, rich and soy-glazed.",
     "tags": ["taiwanese", "signature", "pork"],
     "photos": ["images/lu-rou-fan-1.jpg"],
     "prioritized": true,
     "plate_label": null,
     "date": null
   }
   ```

   - `id`: a lowercase slug, unique. It is also the photo file prefix.
   - `category`: one of the ids in the top-level `categories` list (sets the
     order inside a cuisine).
   - `cuisine`: one of the ids in `cuisines` (sets the menu group), or `null`
     to put it under “More” at the end.
   - `name_alt`: optional Chinese or Japanese name, shown beside the English
     name on the menu, or `null`.
   - `prioritized`: `true` makes it a candidate for a plate on the cart.
   - `plate_label`: the Chinese name for its plate, or `null` (see Plates).
2. Switch it on in the settings page, or add the id to `"visible"` in
   `settings.json` with `true`. A dish missing from `"visible"` stays hidden,
   so new dishes are off until you switch them on.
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

## Settings: what's shown and what's on the cart

`settings.json` holds both:

```json
{
  "board": ["clear-broth-beef-noodle-soup", "lu-rou-fan"],
  "visible": { "lu-rou-fan": true, "ceviche": false }
}
```

- `board`: the dishes on the cart's plates, top of the pole first.
- `visible`: each dish id mapped to `true` (shown) or `false` (hidden).

There are two ways to change it:

- **The settings page** at `/night-market/tools/settings.html`. Nothing links
  to it and search engines are asked not to index it. Pick and order the
  plates, flip dishes on and off, then press **Save to GitHub**. That commits
  `settings.json` for you, and the live site updates about a minute later.
  - Saving needs a fine-grained GitHub token with access to this repo only and
    **Contents: Read and write**, nothing else. The page explains how to make
    one. It is kept only in that browser's local storage, so add it once per
    device. Delete it on GitHub to cut it off everywhere.
  - Without a token the page is read-only. **Copy JSON** still works: paste
    the result over `settings.json` on GitHub and commit.
  - The page can't be truly hidden, because the repo is public and anyone can
    open a URL they guess. The token is the lock: without it nobody can save.
  - A save made on GitHub doesn't reach your local copy until you `git pull`.
- **By hand**: edit `settings.json` on github.com, in the GitHub mobile app or
  here, and commit.

## Plates (the board on the cart)

- Only **prioritized** dishes (`"prioritized": true` in `dishes.json`) are
  offered for plates on the settings page.
- `board` in `settings.json` sets which plates hang and in what order. If
  `board` is missing, the prioritized dishes fill it in `dishes.json` order.
- `plate_limit` at the top of `dishes.json` (7) caps how many show. Extras are
  left off, so listing one too many never breaks the layout.
- `plate_label` holds the Chinese name, written vertically on the plaque.
  `null` shows a placeholder of three boxes.
- Drinks and hidden dishes never get a plate, even if they're in `board`.
- Each plate has a small English name tag under it (`.plate-tag`). Drop that
  element in `app.js` if the Chinese labels replace it.

## Small copy

The intro line, footer line and section notes are blank for now. Fill them in
the `COPY` object at the top of `app.js`; an empty string shows nothing.

## Request form

The form posts to [Web3Forms](https://web3forms.com). Requests arrive by email.
The access key in `index.html` is public by design and can only send mail to the
account that owns it.

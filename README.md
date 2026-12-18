# Steven’s Night Market

A small static menu site for friends, served by GitHub Pages at
<https://stevey8.github.io/night-market/>. Plain HTML, CSS and JavaScript: no
framework, no build step. The page reads `dishes.json` and `visibility.json`
when it loads and builds every view from them.

| File | What it is |
| --- | --- |
| `index.html` | The page: cart, menu, gallery and request views |
| `styles.css` | All styling |
| `app.js` | Loads the JSON and renders everything; small copy lives at the top |
| `dishes.json` | Every dish: the single source of truth |
| `visibility.json` | Which dishes are shown (`true`) or hidden (`false`) |
| `images/` | Dish photos |
| `tools/toggle.html` | Hidden helper page for switching dishes on and off |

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
     "plate": null,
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
2. Add the same id to `visibility.json` with `true`. A dish missing from
   `visibility.json` stays hidden, so new dishes are off until you switch them on.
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

## Show or hide a dish

`visibility.json` maps each dish id to `true` (shown) or `false` (hidden).
Either:

- **Edit it directly** on github.com or in the GitHub mobile app: change
  `true`/`false` and commit. Nothing else lives in that file, so you can’t break
  a description by accident.
- **Use the toggle page** at `/night-market/tools/toggle.html` (linked from
  nowhere). Flip switches, press **Copy JSON**, paste over `visibility.json` on
  GitHub and commit. New dishes are listed first and start off. The page never
  writes anything itself.

## Plates (the board on the cart)

- A dish gets a plate with `"plate": { "order": 1, "label": null }`; `null`
  means no plate.
- `order` sets its position on the pole, lowest first.
- `label` holds the Chinese name, written vertically on the plaque. `null`
  shows a placeholder of three boxes.
- `plate_limit` at the top of `dishes.json` (7) caps how many show. Extras
  beyond the cap are simply left off, so marking one too many never breaks the
  layout.
- Drinks never get a plate.
- Each plate has a small English name tag under it (`.plate-tag`). Drop that
  element in `app.js` if the Chinese labels replace it.
- Hidden dishes never appear on the board, even with a plate.

## Small copy

The intro line, footer line and section notes are blank for now. Fill them in
the `COPY` object at the top of `app.js`; an empty string shows nothing.

## Request form

The form posts to [Web3Forms](https://web3forms.com). Requests arrive by email.
The access key in `index.html` is public by design and can only send mail to the
account that owns it.

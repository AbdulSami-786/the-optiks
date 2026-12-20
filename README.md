# The Optiks — Eyewear Store (Vite + React)

## Run
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build -> dist/
```

## 1. Change brand / WhatsApp / delivery
Everything is in `src/config.js` (name, WhatsApp number, delivery fee, free-delivery limit, store locations, social links).

## 3. About & Contact content
Placeholder text lives in `src/data/siteContent.js` (About story, values, steps, FAQs) and
`src/config.js` (phone, email, hours, addresses). Replace with your real details before launch.

## Categories (fully automatic)
Categories, genders and colours shown in the navbar, footer, homepage tiles, homepage tabs and
the Products filters are all generated from `src/data/products.js` — add a new `category` or
`gender` value to a product and it appears everywhere on its own. Optional per-category cover
photo/description: edit `categoryDetails` at the top of `products.js`.

### Homepage "Shop by category" images
This section pairs a Men/Women card per category automatically (or one wide card for a
category with a single gender, e.g. Kids). It doesn't use product photos — each card looks for
a placeholder file at:
```
public/images/category-<category>-<gender>.jpg   e.g. category-eyeglasses-men.jpg
public/images/category-<category>.jpg             e.g. category-kids.jpg   (single-gender category)
```
Until that file exists, the card shows the site's neutral placeholder. Just drop your photo in
at the matching path — add a new category/gender in `products.js` and its row (and expected
file name) appears automatically, no code change needed. To use a different path or file name
instead, set it in `categoryDetails` in `products.js`:
```js
Sunglasses: { images: { Men: "/images/my-photo.jpg", Women: "/images/other.jpg" } }
```

## 2. Add a product (only 2 steps)
1. Put the image in `public/images/` (e.g. `glasses-13.jpg`).
2. Copy one object in `src/data/products.js`, give it a **new unique `id`**.

Filters, categories, product page, cart, checkout and WhatsApp message all update automatically.
Categories/genders shown in the filter chips are generated from this file.
Replacing the fake images later = just overwrite the files with the same names.

## Contact lenses
Lenses are generated, not typed by hand. After any change below run `npm run lenses:import`.

- **Which lenses show, and in what order:** `data/contact-lenses/published.json`. The other lenses
  from the source list are kept in `source-snapshot.json` and can be added by their handle.
- **Photos:** `public/images/lenses/<slug>.jpg` (extra photos: `<slug>-2.jpg`, `<slug>-3.jpg`).
  `images-needed.csv` gives the file name for every lens that has no photo yet.
- **Your stock, powers or corrections:** `data/contact-lenses/overrides.json`, for example
  `{ "visicon": { "inventory": "verified", "powers": ["-1.00", "-1.25"], "pack": "1 vial" } }`.
  With `powers` filled in, customers pick from a list. Set `"available": false` for sold out.
- **Price check:** `data/contact-lenses/audit.csv` compares every price with the source.

After adding frame photos, run `npm run images:optimize` to create the small WebP versions.

## 3. Orders via website or WhatsApp

The checkout **Place order** button saves customer and order details to Google Sheets through the
customer order Apps Script API. The separate **Order via WhatsApp** button remains available as an
alternative. Product pages can add an item to the cart and proceed to checkout.

### Google Sheets setup

1. Create a Google Sheet for orders and copy its ID from the URL:
   `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`
2. Paste the contents of `apps-script/Code.gs` into an Apps Script project and set
   `SPREADSHEET_ID` near the top of that file.
3. Run `setup()` once to create/update the `Orders` headers and approve spreadsheet and email access.
4. Deploy as a Web app with **Execute as: Me** and **Who has access: Anyone**.
5. Put the deployed `/exec` URL in `STORE_CONFIG.googleSheetApi` in `src/config.js`.
6. After Apps Script changes, deploy a new version. Website checkout only reports success after
   the API confirms that the order was saved. The local API performance changes take effect only
   after the updated `apps-script/Code.gs` is deployed. New orders are saved with `Confirmed`
   status; the appended `Confirmation Email Status` column records `Queued`, `Sending`, `Sent`, or
   `Failed`. An email failure does not undo or duplicate the saved order.

## 4. Deploy
Vercel serves the generated route documents and custom 404 directly; do not add a catch-all
rewrite to `index.html`. The Netlify `_redirects` fallback remains for client-side navigation
on Netlify deployments.

## SEO and Google setup

The production site origin is `STORE_CONFIG.siteUrl` in `src/config.js` (`https://www.theoptiks.pk`).
An optional `VITE_SITE_URL` build environment variable can override it for another deployment.
`npm run build` generates static, server-rendered HTML for the homepage, product listing, About,
Contact, cart, checkout and every product, along with `dist/404.html`, `dist/sitemap.xml` and
`dist/robots.txt`. Titles, descriptions, canonical links, social metadata and JSON-LD are included
in each route's initial HTML. Product pages include Product and breadcrumb structured data, while
cart, checkout, missing-product and free-text/colour/sort variants are marked `noindex`.

The generated pages hydrate into the existing React app, preserving cart and navigation behavior.
Vercel serves the generated route files directly and returns the custom 404 document for unknown
paths; do not add a catch-all rewrite to `index.html`, which would turn missing URLs into soft 404s.
The Netlify `_redirects` file remains for Netlify deployments.

Google Analytics is not enabled by default: configure it only after creating a GA4 property and
deciding how the site should handle analytics consent and its privacy notice. No measurement ID is
stored in this project.

## Structure
```
src/App.jsx                  pages, navbar, cart, checkout
src/styles.css               design tokens + responsive CSS
src/data/products.js         ALL products
src/config.js                ALL store settings
src/utils.js                 price format + totals (single source)
src/services/orderService.js website order submission + WhatsApp messages
apps-script/Code.gs          customer order API Apps Script source
```

## Category card photos

Used under the [Unsplash License](https://unsplash.com/license) (free for commercial use, no credit required). Cropped and lightly colour balanced.

- `public/images/category-coloured-lenses.jpg`: Amanda Dalbjörn, https://unsplash.com/photos/cXo3gVtqwug
- `public/images/category-clear-lenses.jpg`: Ali Shoaee, https://unsplash.com/photos/TfoKG7cp0dw

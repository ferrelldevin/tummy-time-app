# Store assets

Files a store listing asks for that the app itself never serves. They are not in `public/`, so
the service worker does not cache them and no phone downloads them.

| File | Size | For | Drawn from |
|---|---|---|---|
| `icon-1024.png` | 1024 x 1024 | App Store icon (Google Play takes `public/icons/icon-512.png`) | `public/icons/icon.svg`, by `scripts/render-icons.mjs` |

The art is the placeholder "First lift" mark, not the client's logo. Replace it when the client's
logo exists, then run `node scripts/render-icons.mjs`.

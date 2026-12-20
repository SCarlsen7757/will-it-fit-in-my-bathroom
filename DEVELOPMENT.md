# Development guide

## Local development

Use Node.js 24 and npm. Run `npm ci` once, then `npm run dev` and open the local URL printed by Vite. Edit [src/room.config.ts](src/room.config.ts) to change measurements. Vite reloads the page when you save.

Run `npx playwright install chromium` before the first browser test. Then run `npm test` for Vitest, strict TypeScript checks, a production build and Playwright. The browser tests start their own local servers.

Run `npm run build` and `npm run preview` to inspect the production site. GitHub Pages publishes `build/` after tests pass on main.

## Read-only fit API

`npm run build` generates 50,451 JSON files under `build/api/` and copies `llms.txt` into `build/`. Run `npm run preview` to serve them locally. The development server does not generate the API.

| GET path relative to the site | Result |
| --- | --- |
| `api/index.json` | Input ranges, status meanings and examples |
| `api/fit/{width}/{height}.json` | Fit verdict, maximum height and vertical clearance |
| `api/width/{width}.json` | Maximum height |
| `api/height/{height}.json` | Maximum width |

Use whole centimetres without leading zeros. Widths run from 1 to 200 and heights from 1 to 250. A 404 means the result is unavailable. Use the form for decimal measurements because rounding can change the verdict.

The top-level fields assume the closet is flush with the room (`roomDepth`, currently 46 cm). Each lookup also includes `depthRanges` for all positive whole-centimetre depths. Select the last entry whose `fromDepth` is at most your depth. Each range includes its starting depth and ends just before the next one. The final range continues indefinitely. Subtract `roomDepth` from your depth to measure protrusion.

For example, check an 80 × 100 cm closet at 61 cm deep from the browser console on the preview site or GitHub Pages.

```js
const fit = await (await fetch('./api/fit/80/100.json')).json();
const depth = 61;
const verdict = fit.depthRanges.findLast(range => range.fromDepth <= depth);
console.log(verdict.fits, verdict.status, depth - fit.roomDepth); // false, "bad", 15
```

In this room that closet fits through 57 cm (`good`), has at most 2 cm to spare at 58–59 cm (`close`), touches the toilet at 60 cm (`warn`), and overlaps it from 61 cm (`bad`). Only `bad` returns `fits: false`.

`clearance` measures vertical space only. It can be positive even when an obstacle blocks the closet and is `null` beyond the floor width. Maximum dimensions round down to hundredths of a centimetre. Zero means less than 0.01 cm is available.

## Floor obstacles

Edit `obstacles` in [src/room.config.ts](src/room.config.ts). Add one entry per fixture, in centimetres. Omit the array or use `[]` for an empty room.

```ts
obstacles: [
  { type: 'toilet', name: 'Toilet', wall: 'right', offset: 0, width: 71, height: 82, fromBack: 60,
    color: 'cyan', showHitbox: true }
]
```

Use a CSS color name or a three- or six-digit hex code such as `'#00ffff'` for each fixture. The outline and hitbox use that color and the fill uses a darker shade. Omit `color` for blue. Close and exact fits turn amber, and overlaps turn red.

The [item catalog](src/features/front-view/catalog.ts) starts with `type: 'toilet'`. Its tank faces the configured wall. Use `name` for the displayed label. Items without a known type keep their floor marker.

Measure `offset` from the left or right wall to the nearest side of the fixture. It defaults to zero. Measure `width` across the floor and `fromBack` from the wall behind the closet to the nearest edge of the fixture.

Hover over a fixture or floor marker, tap it or focus it with Tab to see its name, dimensions and gaps to the side and back walls. Height appears when measured or estimated by the catalog. Press Escape or tap elsewhere to dismiss.

Set `height` from the floor to the top of the tank. Omit it to use the catalog estimate of 80 cm. Height sets the drawing scale only. Both items stand on the floor, so their footprints determine whether they collide.

Set `showHitbox: true` on a fixture to draw a dashed rectangle around its full width and height. It uses the catalog height if available. For uncatalogued items, supply `height`. Omit `showHitbox` or set it to `false` to hide the outline without changing fit checks.

The closet sits against the taller wall and the back wall. A blank depth uses the room's flush depth (46 cm here). The toilet leaves 60 cm clear behind it, so a 46 cm deep closet has 14 cm to spare. At 60 cm it touches if their widths overlap. Beyond 60 cm the closet must stay outside the rightmost 71 cm. The ceiling can still limit its width further.

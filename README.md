# Will It Fit in My Bathroom?

[Check if a closet fits in my bathroom](https://scarlsen7757.github.io/will-it-fit-in-my-bathroom/)

Every time I found a closet I liked, I’d go back to the bathroom with a tape measure to see if it would fit under the sloping ceiling.

The ceiling has yet to move. So I measured it one last time and made a website.

If you stumbled across this while shopping for a closet, you’re welcome to try it. Just keep in mind that a green light means it fits in **my** bathroom.

If yours happens to be the same shape and size, welcome aboard. That doubles the user base.

## Check a closet with HTTP GET

An AI or script can [read the JSON guide](https://scarlsen7757.github.io/will-it-fit-in-my-bathroom/api/index.json) or fetch a verdict directly. For a closet 55 cm wide and 135 cm tall, run

```sh
curl https://scarlsen7757.github.io/will-it-fit-in-my-bathroom/api/fit/55/135.json
```

```json
{"unit":"cm","roomDepth":46,"width":55,"maxHeight":138,"height":135,"fits":true,"status":"good","clearance":3}
```

| Path relative to the site | Result |
| --- | --- |
| `api/fit/{width}/{height}.json` | Fit verdict and vertical clearance in cm |
| `api/width/{width}.json` | Maximum height at that width |
| `api/height/{height}.json` | Maximum width at that height |

Use whole centimetres without leading zeros. Widths run from 1 to 200 and heights from 1 to 250 inclusive. A 404 means no result is available. Use the website for decimal measurements, since rounding can change the verdict.

`good` means it fits, `close` means at most 2 cm of margin, `warn` means an exact fit, and `bad` means it doesn't fit. Only `bad` returns `fits: false`. Depth is separate. Subtract `roomDepth` from the closet depth to find how far it sticks out.

Negative clearance means the closet is too tall. If it's wider than the floor, clearance is `null`. Maximum dimensions round down to hundredths of a centimetre. Zero means there's less than 0.01 cm available.

## Build locally

Run `npm ci`, `npx playwright install chromium` and `npm test`. Run `npm run build` to copy the site and generate the API in `dist/`. GitHub Actions rebuilds the files from the same room configuration and calculator as the website on every deployment.

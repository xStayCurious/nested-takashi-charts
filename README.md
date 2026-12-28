# nested-takashi-charts

A nested Harada Method (Takashi Harada) 64-square chart for outlining life direction and long-term goals.

Open `index.html` in a browser. There is no build step, and data stays in that browser's local storage.
Use **Back up or restore** to move it elsewhere.

## Opening a square as its own chart

Any square except the centre can become a new chart. How it ties to its parent is optional and can be changed later:

| Link | What is shared with the parent |
| --- | --- |
| Separate | Nothing. The text is copied, then edited independently. |
| Link centre | The square you opened is the new chart's centre. |
| Link 3×3 | The whole 3×3 becomes the new chart's centre 3×3. |

Linked squares are stored once, in the parent, so there is nothing to sync.
Linking an outer square's 3×3 centres the new chart on that 3×3's pillar, and the square you chose gets eight squares of its own.

## Code notes

- Squares are keyed `g` (goal), `p0`-`p7` (pillars) and `a00`-`a77` (pillar, then square).
- `addr()` follows links to where a square is stored.
- `store` is the only code that touches storage. Replace it to use a server.
- `normalise()` validates saved and imported data.

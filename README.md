# Netacha

Netacha (nested Takashi charts) is a place to outline your life direction and long-term goals on a 64-square Harada chart (the Takashi Harada method). Open any square as a chart of its own.

It is a static web app that works offline and can be installed on a phone or computer. Charts are saved in the browser and, if you choose, as Markdown files in your own Google Drive or a local folder. There is no database. One small Cloudflare Worker keeps people signed in to Google, and it stores nothing.

- [Put it online and turn on Google Drive](docs/setup.md)
- [The Markdown format](docs/markdown-format.md)

## Opening a square as its own chart

| Link | What is shared with the parent |
| --- | --- |
| Separate | Nothing. The text is copied, then edited independently. |
| Link centre | The square you opened is the new chart's centre. |
| Link 3×3 | The whole 3×3 becomes the new chart's centre 3×3. |

Linking an outer square's 3×3 centres the new chart on that 3×3's pillar, and the square you chose gets eight squares of its own.

## Code

Plain JavaScript modules, with no dependencies or build step.

| File in `public/` | Job |
| --- | --- |
| `model.js` | Charts, squares and links. A linked square is stored once, in the parent |
| `markdown.js` | Reads and writes the files |
| `sync.js` | Three-way merge between the app and a set of files |
| `drive.js`, `folder.js` | Where the files live. A new home needs `list`, `read`, `write` and `remove` |
| `app.js` | The interface |
| `../worker/index.js` | Google sign-in. The long-lived key lives encrypted in a cookie, never on a server |

`npm start` runs it and `npm test` tests the model, format, syncing and sign-in.

# The Markdown format

One file per chart, plus `Settings.md` and `Loose thoughts.md`. The files are meant to be read and edited by hand.

```markdown
---
harada: chart
id: health
parent: "[[A life that feels like my own]]"
parent-id: life
square: p0
link: 3x3
---

# Health

> Notes about the goal.

## Sleep like it matters {This season} -> [[Better sleep]]

- Dark, cool bedroom {#2e7d3e}
  > Notes about this square.
- (empty)
  + List
    - Blackout curtains
      > Notes about this item.
  + Path
    1. Phone out of the room {here}
    2. Asleep by eleven
- No caffeine after noon {Three to five years}
```

| Part | Meaning |
| --- | --- |
| `# Title` | The centre square |
| `## Heading` | The eight pillars, in reading order around the centre |
| `- Item` | The eight squares around that pillar, in the same order |
| `> Text` | Notes for the line above |
| `+ List` | Starts the list for the line above. Its items follow, indented |
| `+ Path: Name` | Starts a path for the line above. A square can have several; the name is optional. `{here}` marks the current stage |
| `{Name}` | Horizon. An unknown name creates a new one |
| `{#2e7d3e}` | Colour |
| `{feeling: reaching}` | How you feel about a square or path: `curious`, `calling me`, `reaching`, `at home`, `needs care` or `resting`. The older `{stage: …}` is still read |
| `-> [[File]]` | The chart opened from this square. Written for reading; the nested file's own details decide |
| `(empty)` | A blank square that holds its place. Blanks at the end are left out |

## Details at the top

- `harada: chart` marks a file as a chart. Files without it are ignored and never changed.
- `id` is the chart's permanent identity. Leave it out of a new file and the app adds one.
- `square` is where the chart sits in its parent: `p0` to `p7` for a pillar, `a00` to `a77` for pillar then square.
- `link` is `separate`, `centre` or `3x3`.
- Anything else, such as Obsidian tags, is kept as it is.

## Good to know

- With `centre` or `3x3`, the linked squares appear in both files. Editing them in either one works. If both change differently, the parent wins.
- Text the app doesn't recognise, including a ninth item, becomes notes. Nothing is dropped, but files are tidied into this layout when saved.
- Write `\{`, `\}`, `\\` and `\[\[` for those characters themselves, and `<br>` for a line break inside a square.
- In Google Drive the app sees only files it created. Edit those freely, but bring in new files with **Files and backup**. In a local folder, new files are picked up directly.

## How changes are merged

Lists and paths are merged line by line: additions from both sides stay, and a line removed on one side goes unless the other changed its note. Each file is compared with the version both sides last agreed on. Edits to different squares are combined. If one square was changed in two places, this device's text stays and the other is added to its notes as "Other version". Deleting a chart loses to an edit made elsewhere at the same time.

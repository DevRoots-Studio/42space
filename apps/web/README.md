# 42space website

The home page and the documentation, built with [TanStack Start](https://tanstack.com/start).
Every page is prerendered, so the result is a folder of static files.

```bash
pnpm install                          # once, from the repository root
pnpm dev                              # http://localhost:3000, reloading on save
pnpm --filter @42space/web build      # static site in apps/web/dist/client
pnpm --filter @42space/web test       # the console on the home page
```

| Path | What lives there |
|---|---|
| `content/docs/` | the documentation, in Markdown |
| `plugins/docs.ts` | compiles the Markdown, the sidebar and the search index during the build |
| `src/components/home/` | the home page, one file per section, and its 3D scenes in `scene/` |
| `src/components/home/console/` | the console you can use on the home page |
| `src/components/docs/` | the documentation layout and search |
| `src/styles/tokens.css` | colours, fonts and motion for both themes |
| `public/` | the logo, icons and social card |

## Writing documentation

Add a Markdown file to `content/docs/guide` or `content/docs/reference`. It needs a
`sidebar_position`, a `description` and a `# Title`. Link to other pages by file
(`[repos](./repos.md)`): the build fails on a link to a page or heading that doesn't exist.

- `:::tip`, `:::note` and `:::caution`, closed by `:::`, make a callout.
- ````toml title="config.toml"``` puts a file name above a code block.
- `![caption](./figure.svg)` places an SVG in the page, where it follows the theme.

## Design

The home page is a cluster hall in 3D. Your setup is a tower of blocks, and a small case
carries the list of them from seat to seat. Blue is the building; orange, yellow, sky and
white are the blocks. The documentation uses the same colours and has a dark theme.

- `scene/hall.ts` is the hall and its camera, `scene/pile.ts` the pile you build by picking
  tools, and `scene/parts.ts` the blocks and the case they share. Both load after the page
  and draw only while something moves.
- The seats the story visits and the camera angles are the lists at the top of `hall.ts`.
  Text sits on the left, so keep those seats at the left end of a row.
- With reduced motion everything jumps to its final state. Without WebGL the page shows
  `public/hall.webp`. Take that picture and the social card again when the hall changes.

The logo is that case, with your quota as a gauge on it. The DevRoots hexagon and links are
in `src/components/devroots.tsx` and `src/site.ts`.

## The console on the home page

It is a copy of `42space tui` in the browser, with no terminal and no server behind it.

- `machine.ts` pretends to be one student's account on two computers and answers each
  command. A command it leaves out says so.
- `session.ts` follows `apps/cli/src/space42/cli/tui.py`: the panels, the keys, the questions.
- `console.tsx` draws it, with real buttons and a real text field.

`tests/recordings/` holds what the real 42space printed on a test machine, and the tests
check that the copy prints the same. When the output of a command changes in `apps/cli`,
record it again, then follow the failing test. `help.json` is the output of `--help`.

## Deploying to Vercel

Set the project's Root Directory to `apps/web`; `vercel.json` holds the rest.
Analytics load only on Vercel.

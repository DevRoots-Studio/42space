# 42space documentation

The site at [docs.42space.siglag.com](https://docs.42space.siglag.com), built with
[TanStack Start](https://tanstack.com/start) and prerendered to a folder of static files.

```bash
pnpm install                          # once, from the repository root
pnpm --filter @42space/docs dev       # http://localhost:3001, reloading on save
pnpm --filter @42space/docs build     # static site in apps/docs/dist/client
```

| Path | What lives there |
|---|---|
| `content/` | the pages, in Markdown |
| `plugins/docs.ts` | compiles the Markdown, the sidebar and the search index during the build |
| `src/components/` | the layout, menu and search |
| `src/styles/` | the layout and the dark theme |
| `../../packages/ui/` | what it shares with the website: logo, colours, footer, addresses |

## Writing documentation

Add a Markdown file to `content/guide` or `content/reference`. It needs a
`sidebar_position`, a `description` and a `# Title`. Link to other pages by file
(`[repos](./repos.md)`): the build fails on a link to a page or heading that doesn't exist.

- `:::tip`, `:::note` and `:::caution`, closed by `:::`, make a callout.
- ````toml title="config.toml"``` puts a file name above a code block.
- `![caption](./figure.svg)` places an SVG in the page, where it follows the theme.

## Deploying to Vercel

Set the project's Root Directory to `apps/docs`; `vercel.json` holds the rest.
Links from before the move (`/docs/guide/…`) redirect to the new ones.

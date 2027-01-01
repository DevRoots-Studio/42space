import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve } from "node:path";
import { fromHighlighter } from "@shikijs/markdown-it/core";
import createMarkdownIt, { type MarkdownIt, type Token } from "markdown-it";
import { createCssVariablesTheme, createHighlighter } from "shiki";
import type { Plugin } from "vite";

export type Heading = { id: string; text: string; level: number };
export type Doc = { path: string; title: string; description: string; html: string; headings: Heading[] };
export type NavItem = { path: string; section: string; title: string; description: string };
export type SearchEntry = { path: string; hash: string; page: string; heading: string; text: string };

const SECTIONS = ["guide", "reference"];
const NAV = "virtual:docs/nav";
const SEARCH = "virtual:docs/search";

/** Code is coloured by --shiki-* variables, so one build of the HTML serves both themes. */
const theme = createCssVariablesTheme({ name: "css-variables", variablePrefix: "--shiki-" });

/** What the renderer knows about the page it is writing. */
type Env = { file: string; headings: Heading[] };

type Source = { file: string; path: string; section: string; order: number; data: Record<string, string>; body: string };

/**
 * Compiles the Markdown in `root` while the site builds, so readers download plain HTML and no parser.
 * A link to a page or a heading that doesn't exist fails the build.
 */
export function docs(root: string): Plugin {
  const base = resolve(root);
  let markdown: MarkdownIt | undefined;

  const pages = (): Source[] =>
    SECTIONS.flatMap((section) =>
      readdirSync(join(base, section))
        .filter((name) => name.endsWith(".md"))
        .map((name) => read(join(base, section, name), base))
        .sort((a, b) => a.order - b.order),
    );

  return {
    name: "42space-docs",
    enforce: "pre",
    resolveId: (id) => (id === NAV || id === SEARCH ? `\0${id}` : undefined),
    async load(id) {
      if (id === `\0${NAV}`) {
        const nav: NavItem[] = pages().map(({ path, section, data }) => ({
          path,
          section,
          title: data.title,
          description: data.description,
        }));
        return `export default ${JSON.stringify(nav)}`;
      }
      if (id === `\0${SEARCH}`) {
        markdown ??= await createMarkdown(base);
        const parser = markdown;
        return `export default ${JSON.stringify(pages().flatMap((page) => searchEntries(parser, page)))}`;
      }
      const file = id.split("?")[0];
      if (!file.endsWith(".md") || relative(base, file).startsWith("..")) return;
      markdown ??= await createMarkdown(base);
      const source = read(file, base);
      const env: Env = { file, headings: [] };
      const html = markdown.render(source.body, env);
      const doc: Doc = {
        path: source.path,
        title: source.data.title,
        description: source.data.description,
        html,
        headings: env.headings,
      };
      return { code: `export default ${JSON.stringify(doc)}`, moduleType: "js" };
    },
    handleHotUpdate({ file, server }) {
      if (!file.startsWith(base.replaceAll("\\", "/"))) return;
      server.moduleGraph.invalidateAll();
      server.ws.send({ type: "full-reload" });
      return [];
    },
  };
}

/** Splits a page into its frontmatter, its title (the first `#` heading) and the rest. */
function read(file: string, base: string): Source {
  const text = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  const match = /^---\n([\s\S]*?)\n---\n\s*# (.+)\n([\s\S]*)$/.exec(text);
  if (!match) throw new Error(`${file}: expected frontmatter followed by a "# Title"`);
  const data = Object.fromEntries(
    match[1].split("\n").map((line) => {
      const colon = line.indexOf(":");
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim().replace(/^"(.*)"$/, "$1")];
    }),
  );
  const slug = relative(base, file).replaceAll("\\", "/").replace(/\.md$/, "");
  return {
    file,
    path: `/docs/${slug}`,
    section: slug.split("/")[0],
    order: Number(data.sidebar_position ?? 99),
    data: { ...data, title: match[2].trim() },
    body: match[3],
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .trim()
    .replace(/\s/g, "-");
}

async function createMarkdown(base: string): Promise<MarkdownIt> {
  const highlighter = await createHighlighter({ themes: [theme], langs: ["bash", "toml", "json"] });
  const md = createMarkdownIt({ html: false, typographer: true, quotes: "“”‘’" });
  md.use(fromHighlighter(highlighter as never, { theme: "css-variables", fallbackLanguage: "text" as never }));
  const { escapeHtml } = md.utils;

  const anchors = new Map<string, Set<string>>();
  const anchorsOf = (file: string): Set<string> => {
    let ids = anchors.get(file);
    if (!ids) {
      ids = new Set();
      const tokens = md.parse(read(file, base).body, {});
      tokens.forEach((token, index) => token.type === "heading_open" && ids?.add(slugify(tokens[index + 1].content)));
      anchors.set(file, ids);
    }
    return ids;
  };

  callouts(md);

  md.renderer.rules.heading_open = (tokens, index, _options, env) => {
    const { headings } = env as Env;
    const inline = tokens[index + 1];
    const id = slugify(inline.content);
    const text = plain(inline.children ?? []);
    const level = Number(tokens[index].tag.slice(1));
    headings.push({ id, text, level });
    return `<h${level} id="${id}"><a class="anchor" href="#${id}">`;
  };
  md.renderer.rules.heading_close = (tokens, index) => `</a></${tokens[index].tag}>\n`;

  // A short name such as `--secret` never breaks across lines.
  md.renderer.rules.code_inline = (tokens, index) => {
    const { content } = tokens[index];
    return `<code${content.length <= 30 ? ' class="short"' : ""}>${escapeHtml(content)}</code>`;
  };

  // Wide tables scroll inside their own box instead of stretching the page.
  md.renderer.rules.table_open = () => `<div class="table" tabindex="0" role="region" aria-label="Table"><table>`;
  md.renderer.rules.table_close = () => `</table></div>\n`;

  const link = md.renderer.rules.link_open;
  md.renderer.rules.link_open = (tokens, index, options, env, self) => {
    const token = tokens[index];
    const href = String(token.attrGet("href"));
    if (!/^([a-z]+:|\/)/i.test(href)) token.attrSet("href", resolveLink(href, (env as Env).file, base, anchorsOf));
    return link ? link(tokens, index, options, env, self) : self.renderToken(tokens, index, options);
  };

  // `![caption](./figure.svg)` puts the SVG in the page, where it takes the colours of the theme.
  md.renderer.rules.image = (tokens, index, _options, env) => {
    const file = resolve(dirname((env as Env).file), String(tokens[index].attrGet("src")));
    const label = escapeHtml(tokens[index].content);
    const svg = readFileSync(file, "utf8").replace(/<\?xml[^>]*>\s*/, "");
    return `<span class="figure" role="img" aria-label="${label}">${svg}</span>`;
  };

  const fence = md.renderer.rules.fence;
  md.renderer.rules.fence = (tokens, index, options, env, self) => {
    const { info } = tokens[index];
    const title = /title="([^"]+)"/.exec(info)?.[1];
    const language = info.split(" ")[0];
    const code = fence ? fence(tokens, index, options, env, self) : "";
    const caption = title ? `<figcaption>${escapeHtml(title)}</figcaption>` : "";
    return `<figure class="code" data-language="${escapeHtml(language)}">${caption}${code}<button type="button" class="copy" data-copy>Copy</button></figure>\n`;
  };

  return md;
}

/** `:::tip Optional title` … `:::` becomes an aside. */
function callouts(md: MarkdownIt): void {
  md.block.ruler.before("fence", "callout", (state, start, end, silent) => {
    const line = (n: number) => state.src.slice(state.bMarks[n] + state.tShift[n], state.eMarks[n]);
    const open = /^:::(tip|note|caution)(?: (.+))?$/.exec(line(start));
    if (!open) return false;
    if (silent) return true;
    let close = start + 1;
    while (close < end && line(close) !== ":::") close++;
    if (close === end) throw new Error(`":::${open[1]}" is never closed`);
    const [, kind, title = kind[0].toUpperCase() + kind.slice(1)] = open;
    const token = state.push("callout_open", "aside", 1);
    token.meta = { kind, title };
    const { lineMax } = state;
    state.lineMax = close;
    state.md.block.tokenize(state, start + 1, close);
    state.lineMax = lineMax;
    state.push("callout_close", "aside", -1);
    state.line = close + 1;
    return true;
  });
  md.renderer.rules.callout_open = (tokens, index) => {
    const { kind, title } = tokens[index].meta as { kind: string; title: string };
    return `<aside class="callout ${kind}"><strong>${md.utils.escapeHtml(title)}</strong>\n`;
  };
}

function resolveLink(href: string, from: string, base: string, anchorsOf: (file: string) => Set<string>): string {
  const [target, hash] = href.split("#");
  const file = target ? resolve(dirname(from), target) : from;
  if (!existsSync(file)) throw new Error(`${from}: broken link to ${href}`);
  if (hash && !anchorsOf(file).has(hash)) throw new Error(`${from}: no heading for ${href}`);
  const path = posix.join("/docs", relative(base, file).replaceAll("\\", "/").replace(/\.md$/, ""));
  return hash ? `${path}#${hash}` : path;
}

function plain(tokens: Token[]): string {
  return tokens.map((token) => (token.type === "softbreak" ? " " : token.content)).join("");
}

/** One entry per heading, holding the text below it, so a result opens at the right place. */
function searchEntries(md: MarkdownIt, page: Source): SearchEntry[] {
  const entry = (heading: string, hash: string): SearchEntry => ({
    path: page.path,
    hash,
    page: page.data.title,
    heading,
    text: "",
  });
  const entries = [entry("", "")];
  entries[0].text = page.data.description;
  const tokens = md.parse(page.body, {});
  tokens.forEach((token, index) => {
    if (token.type === "heading_open") {
      const inline = tokens[index + 1];
      entries.push(entry(plain(inline.children ?? []), slugify(inline.content)));
    } else if (token.type === "fence" || (token.type === "inline" && tokens[index - 1].type !== "heading_open")) {
      const last = entries[entries.length - 1];
      last.text += ` ${token.type === "fence" ? token.content : plain(token.children ?? [])}`;
    }
  });
  return entries.map((item) => ({ ...item, text: item.text.replace(/\s+/g, " ").trim() }));
}

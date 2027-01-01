import helpText from "./help.json" with { type: "json" };

/**
 * A pretend cluster for the console on the home page: one account, two computers.
 * `run` answers like the real command line. The wording follows apps/cli, so change both together.
 * Nothing here reads a clock or a random number: the page is rendered on the server first.
 */

export type Result = { code: number; output: string; seconds: number };
export type Item = { label: string; sub: string; facts: string[]; actions: Action[] };
export type Action = { key: string; label: string; argv: string[] };
export type Finding = { id: string; summary: string; hint: string; target: string };

type Repo = { remote: string; secrets: string[] };
type Tool = {
  name: string;
  strategy: string;
  version?: string;
  previous?: string;
  url?: string;
  packages?: string[];
  versions?: string[];
  repos?: Record<string, Repo>;
  preRelease?: Record<string, boolean>;
  links?: string[];
  needsNode?: boolean;
};
type Host = {
  /** What is installed here: tool name → the recipe it was installed from. */
  receipts: Map<string, string>;
  files: Map<string, number>;
  clones: Set<string>;
  lastSync?: { at: number; ok: number };
};
type Commit = { sha: string; at: number; subject: string; pushed: boolean };
type Args = { positional: string[]; flags: Set<string>; values: Record<string, string> };

/** A lookup that visitors’ words can go into: it has no built-in names such as "constructor". */
const table = <Value>(entries: Record<string, Value>): Record<string, Value> =>
  Object.assign(Object.create(null), entries);

const help = table<string>(helpText);
const HOME = "/home/student";
const GOINFRE = "/goinfre/student";
const ROOT = `${GOINFRE}/42space`;
const REPO = `${HOME}/.config/42space`;
const HOME_SIZE = 4.5 * 2 ** 30;
const MB = 2 ** 20;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const START = Date.UTC(2027, 0, 4, 9, 42, 5);

const HOSTS = ["c2r4s5", "c3r1s2"] as const;
export type HostName = (typeof HOSTS)[number];

/** Releases 42space can find by itself. `known` holds the start of the checksum and the sizes in MB. */
const CATALOG = table<{
  url: (version: string) => string;
  exists: RegExp;
  latest: (version: string) => string;
  checked: boolean;
  seconds: number;
  known: Record<string, [sha: string, folder: number, download: number]>;
}>({
  go: {
    url: (v) => `https://go.dev/dl/go${v}.linux-amd64.tar.gz`,
    exists: /^1\.2[1-7](\.\d)?$/,
    latest: () => "1.27.5",
    checked: false,
    seconds: 2.4,
    known: { "1.24.0": ["dea9ca38a0b852a7", 240.5, 74.8], "1.27.5": ["174b28eaedab04ef", 233.3, 67.5] },
  },
  node: {
    url: (v) => `https://nodejs.org/dist/v${v}/node-v${v}-linux-x64.tar.xz`,
    exists: /^(1[89]|2[0-5])\.\d{1,2}\.\d$/,
    latest: (v) => (v.startsWith("22.") ? "22.24.0" : v),
    checked: true,
    seconds: 3.6,
    known: { "22.11.0": ["83bf07dd343002a2", 173.4, 27.9], "22.24.0": ["d97f6cf3dcda8aac", 186.2, 29.4] },
  },
  nvim: {
    url: (v) => `https://github.com/neovim/neovim/releases/download/v${v}/nvim-linux-x86_64.tar.gz`,
    exists: /^0\.1[1-3]\.\d$/,
    latest: () => "0.13.0",
    checked: false,
    seconds: 0.3,
    known: { "0.11.0": ["fe0a5bc79e64c5e4", 32.8, 10.4], "0.13.0": ["c5729f72f4e1928b", 35.8, 11.4] },
  },
});
const JQ = "https://github.com/jqlang/jq/releases/download/jq-{version}/jq-linux-amd64";
const PACKAGE_SETS = table({ npm: "npm-globals", uv: "uv-tools", vscode: "vscode-extensions" });
const SECONDS: Record<string, number> = { "npm-global": 1.2, "uv-tool": 1.7, "uv-python": 0.6, "vscode-ext": 1.8 };
const EXTENSIONS = table({ "ms-python.python": "2026.18.0", "esbenp.prettier-vscode": "12.1.0" });

const REPOS = table<Repo>({
  libft: { remote: "git@github.com:student/libft.git", secrets: [] },
  myproject: { remote: "git@github.com:student/myproject.git", secrets: [".env"] },
});
const PRETTIER: Finding = {
  id: "7cc2b969",
  summary: "npm package prettier (in the managed prefix) is not tracked",
  hint: "",
  target: "npm:prettier",
};
const unsynced = (name: string): Finding => ({
  id: digest(`repo ${name}`, 8),
  summary: `git repo {goinfre}/${name} is not synced`,
  hint: "other machines clone it from its remote; secrets stay in HOME, never in git",
  target: `repo:${GOINFRE}/${name}`,
});
const CACHES = [
  { name: "Chrome", path: "~/.cache/google-chrome", size: 171.7 * MB },
  { name: "Firefox", path: "~/.cache/mozilla/firefox", size: 61 * MB },
];

/** Options each simulated command takes. The ones in `values` are followed by a value. */
const OPTIONS = table<{ flags?: string[]; values?: string[]; needs?: string; min?: string; max?: number; choices?: string[] }>({
  init: {},
  status: {},
  doctor: {},
  repos: {},
  scan: { flags: ["--background"] },
  review: { flags: ["--list", "--yes"] },
  sync: { flags: ["--dry-run", "--auto", "--quiet", "--verbose"] },
  gc: { flags: ["--dry-run"] },
  enable: {},
  clean: { flags: ["--dry-run"], min: "what", max: 1, choices: ["browsers"] },
  journal: { values: ["-n"], max: 1, choices: ["show", "clear"] },
  log: { flags: ["--patch"], values: ["-n"] },
  quota: { values: ["--top"] },
  vscode: { flags: ["--dry-run"], max: 1, choices: ["list", "profiles", "repair"] },
  env: { min: "action", max: 2, choices: ["set", "unset", "list"] },
  path: { min: "action", max: 2, choices: ["add", "remove", "list"] },
  recipe: { min: "action", max: 2, choices: ["new", "approve", "list"] },
  remote: {
    min: "action",
    max: 2,
    choices: ["set", "show", "status", "push", "pull", "auto-commit", "auto-push"],
  },
  add: {
    flags: ["--no-sync", "--binary", "--pre-release", "--stable"],
    values: ["--url", "--strip", "--bin", "--sha256", "--prefer-system", "--profile", "--secret"],
    min: "TOOL",
    max: 1,
  },
  remove: { values: ["--profile", "--secret"], min: "TOOL", max: 1 },
  upgrade: { values: ["--to"], max: 99 },
  rollback: { min: "TOOL", max: 1 },
  relocate: { flags: ["--accept-loss", "--drop"], values: ["--class"], needs: "--class", min: "path", max: 1 },
});

class Failure extends Error {
  code: number;

  constructor(message: string, code = 1) {
    super(message);
    this.code = code;
  }
}

const usage = (command: string) => help[command].split("\n\n")[0];

function misuse(command: string, problem: string): Failure {
  const name = command ? `42space ${command}` : "42space";
  return new Failure(`${usage(command)}\nerror: ${problem}\nrun \`${name} --help\` for usage and examples`, 2);
}

function parse(command: string, words: string[]): Args {
  const { flags = [], values = [], needs, min, max = 0, choices } = OPTIONS[command];
  const args: Args = { positional: [], flags: new Set(), values: {} };
  const extra: string[] = [];
  for (let index = 0; index < words.length; index++) {
    const [name, inline] = words[index].startsWith("--") ? words[index].split(/=(.*)/s) : [words[index]];
    const option = name === "-v" ? "--verbose" : name === "-p" ? "--patch" : name;
    if (flags.includes(option)) args.flags.add(option);
    else if (values.includes(option)) {
      const value = inline ?? words[++index];
      if (value === undefined) throw misuse(command, `argument ${option}: expected one argument`);
      args.values[option] = value;
    } else if (option.startsWith("-") && option.length > 1) extra.push(words[index]);
    else if (args.positional.length < max) args.positional.push(words[index]);
    else extra.push(words[index]);
  }
  const [first] = args.positional;
  const missing = [!first && min, needs && !(needs in args.values) && needs].filter(Boolean);
  if (missing.length) throw misuse(command, `the following arguments are required: ${missing.join(", ")}`);
  if (choices && first && !choices.includes(first)) {
    throw misuse(command, `unknown choice '${first}' (choose from ${choices.join(", ")})`);
  }
  if (extra.length) throw misuse("", `unrecognized arguments: ${extra.join(" ")}`);
  for (const option of ["-n", "--top"]) {
    const value = args.values[option];
    if (value !== undefined && !/^-?\d+$/.test(value)) {
      throw misuse(command, `argument ${option}: invalid int value: '${value}'`);
    }
  }
  return args;
}

/** A stable stand-in for a hash: the same text always gives the same digits. */
function digest(text: string, length: number): string {
  let out = "";
  for (let round = 0; out.length < length; round++) {
    let hash = 0x811c9dc5 ^ round;
    for (const char of text) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01000193) >>> 0;
    out += hash.toString(16).padStart(8, "0");
  }
  return out.slice(0, length);
}

function bytes(size: number): string {
  if (size < 1024) return `${Math.round(size)}B`;
  const units = ["K", "M", "G"];
  let value = size / 1024;
  while (value >= 1024 && units.length > 1) {
    value /= 1024;
    units.shift();
  }
  return `${value.toFixed(1)}${units[0]}`;
}

function ago(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const [count, unit] =
    seconds < 90
      ? [seconds, "second"]
      : seconds < 90 * 60
        ? [Math.round(seconds / 60), "minute"]
        : seconds < 36 * 3600
          ? [Math.round(seconds / 3600), "hour"]
          : [Math.round(seconds / 86400), "day"];
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`;
}

const packageName = (spec: string) => spec.replace(/(.)@.*$/, "$1").toLowerCase();
const recipe = ({ previous: _, ...tool }: Tool) => JSON.stringify(tool);
const seconds = (value: number) => `(${value.toFixed(1)}s)`;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const sorted = (items: Iterable<string>) => [...new Set(items)].sort();

/** The release files of a tool: the start of its checksum, and the sizes of its folder and its download. */
function release(tool: Tool, version = tool.version ?? ""): { sha: string; folder: number; download: number } {
  const known = CATALOG[tool.name]?.known[version];
  if (known) return { sha: known[0], folder: known[1] * MB, download: known[2] * MB };
  if (tool.name === "jq") return { sha: version === "1.7.1" ? "5942c9b0934e510e" : digest(version, 16), folder: 2.2 * MB, download: 2.2 * MB };
  const near = Object.values(CATALOG[tool.name]?.known ?? { any: ["", 12.4, 4.1] as [string, number, number] })[0];
  return { sha: digest(`${tool.name}${version}`, 16), folder: near[1] * MB, download: near[2] * MB };
}

export class Machine {
  host: HostName = "c2r4s5";
  now = START;
  findings = [PRETTIER, unsynced("libft")];
  private ignored = new Set<string>();
  private hosts: Record<HostName, Host> = {
    c2r4s5: { receipts: new Map(), files: new Map(), clones: new Set(["libft", "myproject"]) },
    c3r1s2: { receipts: new Map(), files: new Map(), clones: new Set() },
  };
  private tools = new Map<string, Tool>();
  private commits: Commit[] = [];
  private remote: string | undefined = "git@github.com:student/42space-env.git";
  private autoCommit = true;
  private autoPush = false;
  private env = new Map<string, string>();
  private path: string[] = [];
  private journal = [{ at: START - 50 * MINUTE, command: "npm install -g prettier", folder: HOME }];
  private caches = [...CACHES];
  private lines: string[] = [];
  private spent = 0;

  constructor(start: "example" | "empty" = "example") {
    if (start === "empty") {
      this.remote = undefined;
      this.caches = [];
      this.findings = [];
      this.journal = [];
      this.locked = this.packages();
      return;
    }
    const tools: Tool[] = [
      { name: "node", strategy: "archive", version: "22.11.0" },
      { name: "npm-globals", strategy: "npm-global", packages: ["typescript"], needsNode: true },
      { name: "jq", strategy: "binary", version: "1.7.1", url: JQ },
      { name: "repos", strategy: "git-repos", repos: { myproject: REPOS.myproject } },
      {
        name: "vscode-extensions",
        strategy: "vscode-ext",
        packages: ["esbenp.prettier-vscode", "ms-python.python"],
        preRelease: { "esbenp.prettier-vscode": true },
      },
    ];
    for (const tool of tools) {
      this.tools.set(tool.name, tool);
      this.place(tool);
    }
    this.locked = this.packages();
    this.here.lastSync = { at: START - 12 * MINUTE, ok: 5 };
    this.commits = (
      [
        ["93d5b6a", 21, "add node 22.11.0"],
        ["85f99c8", 21, "add npm package typescript"],
        ["db91dba", 21, "lock package versions"],
        ["8c9a8e2", 16, "add jq 1.7.1"],
        ["dff3085", 9, "sync repo myproject"],
        ["9e746a8", 9, "add vscode extension ms-python.python"],
        ["29ae46b", 9, "lock package versions"],
        ["d090c2c", 4, "add vscode extension esbenp.prettier-vscode (pre-release)"],
        ["00cd151", 4, "lock package versions"],
      ] as const
    ).map(([sha, days, subject]) => ({ sha, at: START - days * DAY, subject: `42space: ${subject}`, pushed: true }));
  }

  get elsewhere(): HostName {
    return this.host === HOSTS[0] ? HOSTS[1] : HOSTS[0];
  }

  /** Sit down at the other computer: HOME follows the account, goinfre does not. */
  move(): HostName {
    this.host = this.elsewhere;
    this.now += 3 * MINUTE;
    return this.host;
  }

  run(argv: string[]): Result {
    return this.record(() => this.command(argv));
  }

  decide(finding: Finding, choice: "accept" | "done" | "ignore"): Result {
    return this.record(() => {
      if (choice === "accept" && !this.accept(finding)) {
        this.say("could not apply it; the lines above say why");
        return 1;
      }
      this.findings = this.findings.filter(({ id }) => id !== finding.id);
      if (choice === "ignore") this.ignored.add(finding.id);
      this.say(`${{ accept: "applied", done: "marked done by hand", ignore: "ignored forever" }[choice]}: ${finding.summary}`);
      return choice === "accept" ? this.sync() : 0;
    });
  }

  private accept({ target }: Finding): boolean {
    try {
      return this.add([target, "--no-sync"]) === 0;
    } catch (problem) {
      if (!(problem instanceof Failure)) throw problem;
      this.say(`error: ${problem.message}`);
      return false;
    }
  }

  /** The rows of the Tools, Repos and VS Code panels. */
  items(panel: string): Item[] {
    const broken = this.broken();
    if (broken) return [{ label: "manifest has errors", sub: broken, facts: [], actions: [] }];
    if (panel === "Repos") {
      return Object.entries(this.tools.get("repos")?.repos ?? {}).map(([name, repo]) => ({
        label: name,
        sub: repo.remote,
        facts: [
          `path      {goinfre}/${name}`,
          `secrets   ${repo.secrets.join(", ") || "none"}`,
          `state     ${this.here.clones.has(name) ? "in place" : "not cloned here"}`,
        ],
        actions: [
          { key: "s", label: "sync (clone and link secrets)", argv: ["sync"] },
          { key: "x", label: "stop managing this repo", argv: ["remove", `repo:${name}`] },
        ],
      }));
    }
    if (panel === "VS Code") {
      const tool = this.tools.get("vscode-extensions");
      return (tool?.packages ?? []).map((extension) => {
        const name = packageName(extension);
        return {
          label: name,
          sub: extensionVersion(extension),
          facts: [`state     ${this.hasExtension(name) ? "installed" : "not installed (Default)"}`],
          actions: [
            { key: "r", label: "repair all broken extensions", argv: ["vscode", "repair"] },
            { key: "x", label: "stop managing this extension", argv: ["remove", `vscode:${name}`] },
          ],
        };
      });
    }
    return this.specs()
      .filter(({ name }) => name !== "repos" && name !== "vscode-extensions")
      .map(({ name, strategy, version }) => ({
        label: name,
        sub: version ? `${strategy} · ${version}` : strategy,
        facts: [`strategy  ${strategy}`, `file      ${name}.toml`],
        actions: [
          { key: "u", label: "upgrade to the newest version", argv: ["upgrade", name] },
          { key: "b", label: "roll back to the previous version", argv: ["rollback", name] },
          { key: "x", label: "stop managing this tool", argv: ["remove", name] },
        ],
      }));
  }

  private get here(): Host {
    return this.hosts[this.host];
  }

  private specs(): Tool[] {
    return [...this.tools.values()].sort((a, b) => (a.name < b.name ? -1 : 1));
  }

  private say(...lines: string[]) {
    this.lines.push(...lines);
  }

  private record(action: () => number): Result {
    this.lines = [];
    this.spent = 0;
    let code: number;
    try {
      code = action();
    } catch (problem) {
      if (!(problem instanceof Failure)) throw problem;
      this.say(problem.code === 2 ? problem.message : `error: ${problem.message}`);
      code = problem.code;
    }
    this.now += this.spent * 1000 + 4000;
    return { code, output: this.lines.join("\n"), seconds: this.spent };
  }

  private command(argv: string[]): number {
    const [name = "", ...words] = argv;
    if (words.includes("--help") || words.includes("-h") || ["--help", "-h"].includes(name)) {
      this.say(help[name.startsWith("-") ? "" : name] ?? help[""]);
      return 0;
    }
    if (name === "--version") {
      this.say("42space 0.7.0");
      return 0;
    }
    switch (name) {
      case "add":
        return this.add(words);
      case "remove":
        return this.remove(words);
      case "upgrade":
        return this.upgrade(words);
      case "rollback":
        return this.rollback(words);
      case "env":
      case "path":
        return this.environment(name, words);
      case "remote":
        return this.remotes(words);
      case "vscode":
        return this.vscode(words);
    }
    if (!(name in OPTIONS)) return this.missing(name);
    const args = parse(name, words);
    switch (name) {
      case "status":
        return this.status();
      case "doctor":
        return this.doctor();
      case "sync":
        return this.sync({
          dryRun: args.flags.has("--dry-run"),
          verbose: args.flags.has("--verbose"),
          quiet: args.flags.has("--quiet"),
        });
      case "scan":
        return this.scan();
      case "review":
        return this.review(args);
      case "gc":
        return this.gc(args.flags.has("--dry-run"));
      case "clean":
        return this.clean(args.flags.has("--dry-run"));
      case "quota":
        return this.quota(Number(args.values["--top"] ?? 0));
      case "relocate":
        return this.relocate(args);
      case "repos":
        return this.repos();
      case "journal":
        return this.commandJournal(args);
      case "log":
        return this.log(args);
      case "recipe":
        if (args.positional[0] !== "list") return this.missing("recipe");
        this.say("no script recipes (create one with `42space recipe new <name> --version <v>`)");
        return 0;
      case "enable":
        this.say("shell integration already installed");
        return 0;
      default:
        this.say(`initialized ${REPO}`, `machine root: ${ROOT}`);
        return 0;
    }
  }

  private missing(name: string): number {
    this.say(
      `42space ${name} is left out of this copy on the website.`,
      "It works in the real tool; its help is here too:",
      `    42space ${name} --help`,
    );
    return 1;
  }

  // The setup in HOME

  private commit(subject: string, quiet = false) {
    if (!this.autoCommit) return;
    const sha = digest(`${subject}${this.commits.length}`, 7);
    this.commits.push({ sha, at: this.now + this.spent * 1000, subject: `42space: ${subject}`, pushed: false });
    if (!quiet) this.say(`committed: 42space: ${subject}`);
    if (this.autoPush && this.remote) {
      for (const commit of this.commits) commit.pushed = true;
      if (!quiet) this.say("pushed to remote");
    }
  }

  private unpushed(): Commit[] {
    return this.remote ? this.commits.filter(({ pushed }) => !pushed).reverse() : [];
  }

  private broken(): string | undefined {
    if (this.tools.get("npm-globals")?.needsNode && !this.tools.has("node")) {
      return "npm-globals requires unknown tool 'node'";
    }
  }

  private check() {
    const broken = this.broken();
    if (broken) throw new Failure(broken);
  }

  /** What `sync` would do about a tool on this computer, or nothing when it is up to date. */
  private reason(tool: Tool): string | undefined {
    const installed = this.here.receipts.get(tool.name);
    if (installed === undefined) return "not installed";
    if (installed !== recipe(tool)) return "recipe changed";
  }

  get upToDate(): boolean {
    const { receipts } = this.here;
    return receipts.size === this.tools.size && this.specs().every((tool) => !this.reason(tool));
  }

  private hasExtension(name: string): boolean {
    const receipt = this.here.receipts.get("vscode-extensions");
    return !!receipt && (JSON.parse(receipt) as Tool).packages!.some((extension) => packageName(extension) === name);
  }

  // Installing

  private folder(tool: Tool, version = tool.version) {
    return `${ROOT}/tools/${tool.name}/${version}`;
  }

  private download(tool: Tool, version = tool.version) {
    const { sha } = release(tool, version);
    return `${ROOT}/cache/downloads/${sha}${digest(sha, 48)}`;
  }

  private place(tool: Tool) {
    const { files, clones, receipts } = this.here;
    if (tool.version) {
      const { folder, download } = release(tool);
      files.set(this.folder(tool), folder);
      files.set(this.download(tool), download);
    } else if (tool.strategy !== "git-repos" && tool.strategy !== "link") {
      files.set(`${ROOT}/tools/${tool.strategy}`, 30 * MB * ((tool.packages ?? tool.versions)?.length ?? 1));
    }
    for (const name of Object.keys(tool.repos ?? {})) clones.add(name);
    receipts.set(tool.name, recipe(tool));
  }

  /** Download a release and say how far its checksum can be trusted. */
  private pin(tool: Tool, version: string, sha256?: string) {
    const entry = tool.url ? undefined : CATALOG[tool.name];
    const url = entry ? entry.url(version) : (tool.url ?? "").replaceAll("{version}", version);
    if (sha256) return;
    this.say(`downloading ${url}`);
    this.spent += 0.9;
    if (entry && !entry.exists.test(version)) throw new Failure(`download failed (404): ${url}`);
    const { sha } = release(tool, version);
    this.say(
      entry?.checked
        ? `sha256 verified against upstream checksums: ${sha}…`
        : `sha256 pinned on first use: ${sha}… (no upstream checksum list)`,
    );
  }

  private sync({ dryRun = false, verbose = false, quiet = false } = {}): number {
    this.check();
    const steps = this.specs().map((tool) => ({ tool, reason: this.reason(tool) }));
    if (dryRun) {
      this.say(
        "plan",
        ...steps.map(
          ({ tool, reason }) => `  ${reason ? "install" : "skip"}`.padEnd(15) + `${tool.name.padEnd(16)} ${reason ?? "up to date"}`,
        ),
      );
      return 0;
    }
    const due = steps.filter(({ reason }) => reason);
    let spent = 0;
    for (const { tool } of due) {
      const cached = tool.version && this.here.files.has(this.folder(tool));
      spent += cached ? 0.1 : (CATALOG[tool.name]?.seconds ?? SECONDS[tool.strategy] ?? 0.1);
      this.place(tool);
    }
    for (const name of this.here.receipts.keys()) if (!this.tools.has(name)) this.here.receipts.delete(name);
    this.spent += spent;
    this.here.lastSync = { at: this.now + this.spent * 1000, ok: steps.length };
    if (due.some(({ tool }) => tool.packages)) this.lock();
    if (quiet) return 0;
    this.say(
      ...due.map(({ tool, reason }) => `  ${tool.name}: ${reason} → installing`),
      ...steps
        .filter(({ reason }) => verbose || reason)
        .map(({ tool, reason }) => `  ✓ ${tool.name.padEnd(16)} ${reason ? "installed" : "up to date"}`),
      `${steps.length} ok ${seconds(spent)}`,
    );
    return 0;
  }

  /** Package sets keep the versions they got in a lock file, which is committed when it changes. */
  private locked = "";
  private packages(): string {
    return JSON.stringify(this.specs().map(({ name, packages }) => [name, packages]));
  }

  private lock() {
    const packages = this.packages();
    if (packages !== this.locked) this.commit("lock package versions", true);
    this.locked = packages;
  }

  private add(words: string[]): number {
    const args = parse("add", words);
    const target = args.positional[0];
    const { flags, values } = args;
    const isExtension = target.startsWith("vscode:");
    if ((flags.has("--pre-release") || flags.has("--stable") || values["--profile"]) && !isExtension) {
      throw new Failure("--pre-release, --stable and --profile only apply to vscode:<publisher.extension>");
    }
    if (flags.has("--pre-release") && flags.has("--stable")) {
      throw new Failure("choose one release channel: --pre-release or --stable");
    }
    if (values["--profile"] && values["--profile"] !== "Default") return this.missing("add --profile");
    if (values["--secret"] && !target.startsWith("repo:")) throw new Failure("--secret only applies to repo:<path>");

    const before = new Map(this.tools);
    let name: string;
    let subject: string;
    if (target.startsWith("repo:")) {
      [name, subject] = this.addRepo(target.slice(5));
    } else if (target.startsWith("npm:")) {
      name = this.addPackage("npm-globals", "npm-global", target.slice(4));
      subject = `add npm package ${target.slice(4)}`;
    } else if (target.startsWith("uv:")) {
      name = this.addPackage("uv-tools", "uv-tool", target.slice(3));
      subject = `add uv tool ${target.slice(3)}`;
    } else if (isExtension) {
      [name, subject] = this.addExtension(target.slice(7), flags);
    } else if (/^python@\d+\.\d+(\.\d+)?$/.test(target)) {
      const version = target.slice(7);
      const current = this.tools.get("python")?.versions ?? [];
      this.tools.set("python", { name: "python", strategy: "uv-python", versions: sorted([...current, version]) });
      [name, subject] = ["python", `add python ${version}`];
    } else {
      [name, subject] = this.addRelease(target, args);
    }
    this.say(`added ${name} → ${REPO}/tools.d/${name}.toml`);
    const old = before.get(name);
    if (!old || recipe(old) !== recipe(this.tools.get(name)!)) this.commit(subject);
    return flags.has("--no-sync") ? 0 : this.sync();
  }

  private addPackage(name: string, strategy: string, item: string): string {
    if (!item) throw new Failure("a package name is required, for example npm:typescript");
    const tool = this.tools.get(name) ?? { name, strategy, packages: [] };
    if (tool.packages?.includes(item)) {
      this.say(`${item} is already in ${name}`);
      return name;
    }
    const needsNode = tool.needsNode || (strategy === "npm-global" && this.tools.has("node"));
    this.tools.set(name, { ...tool, packages: sorted([...(tool.packages ?? []), item]), ...(needsNode && { needsNode }) });
    return name;
  }

  private addExtension(extension: string, flags: Set<string>): [string, string] {
    if (!/^[A-Za-z0-9][\w-]*\.[A-Za-z0-9][\w.-]*(@[\w.+-]+)?$/.test(extension)) {
      throw new Failure(
        `'${extension}' is not an extension id; use publisher.name, e.g. vscode:esbenp.prettier-vscode`,
      );
    }
    const name = "vscode-extensions";
    const key = packageName(extension);
    const tool = this.tools.get(name) ?? { name, strategy: "vscode-ext", packages: [] };
    const others = (tool.packages ?? []).filter((item) => packageName(item) !== key);
    const existing = tool.packages?.includes(extension);
    const preRelease = { ...tool.preRelease };
    const channel = flags.has("--pre-release") ? true : flags.has("--stable") ? false : undefined;
    const switched = channel !== undefined && (preRelease[key] ?? false) !== channel;
    if (switched) preRelease[key] = channel;
    if (existing && !switched) this.say(`${extension} is already managed`);
    this.tools.set(name, { ...tool, packages: sorted([...others, extension]), preRelease });
    const detail = switched ? ` (${channel ? "pre-release" : "stable"})` : "";
    return [name, `add vscode extension ${extension}${detail}`];
  }

  private addRelease(target: string, { flags, values }: Args): [string, string] {
    const [name, version = ""] = target.split(/@(.*)/s);
    if (!version) throw new Failure(`a version is required: 42space add ${name}@<version>`);
    const url = values["--url"];
    if (!url && !(name in CATALOG)) {
      const known = Object.keys(CATALOG).join(", ");
      throw new Failure(`no built-in recipe for '${name}' (known: ${known}); pass --url to describe it`);
    }
    const tool: Tool = {
      name,
      strategy: url && flags.has("--binary") ? "binary" : "archive",
      version,
      ...(url && { url: url.replaceAll(version, "{version}") }),
    };
    this.pin(tool, version, values["--sha256"]);
    this.tools.set(name, tool);
    return [name, `add ${name} ${version}`];
  }

  private addRepo(location: string): [string, string] {
    const path = location.replace(/^~/, HOME).replace("$USER", "student").replace(/\/+$/, "");
    const name = path.slice(GOINFRE.length + 1);
    if (!path.startsWith(`${GOINFRE}/`) || !this.here.clones.has(name) || !REPOS[name]) {
      throw new Failure(`${path || "/"} is not a git repository (no .git inside)`);
    }
    const repo = REPOS[name];
    this.say(`syncing repo ${name}: ${repo.remote} → {goinfre}/${name}`);
    if (repo.secrets.length) {
      this.say(
        `  secret files: ${repo.secrets.join(", ")}`,
        `  kept in ${HOME}/.local/state/42space/secrets/${name} (HOME, mode 600), never in git; linked into the repo`,
      );
    } else {
      this.say("  no secret files found (.env, *.pem, ...); add one with --secret <path>");
    }
    const current = this.tools.get("repos")?.repos ?? {};
    const repos = Object.fromEntries(Object.entries({ ...current, [name]: repo }).sort(([a], [b]) => (a < b ? -1 : 1)));
    this.tools.set("repos", { name: "repos", strategy: "git-repos", repos });
    return ["repos", `sync repo ${name}`];
  }

  private remove(words: string[]): number {
    const args = parse("remove", words);
    const target = args.positional[0];
    if (args.values["--profile"]) return this.missing("remove --profile");
    if (args.values["--secret"]) return this.missing("remove --secret");
    const [kind, item] = target.split(/:(.*)/s);
    if (kind === "repo" && item !== undefined) {
      const name = item.replace(`${GOINFRE}/`, "");
      const repos = table({ ...this.tools.get("repos")?.repos });
      const repo = repos[name];
      if (!repo) throw new Failure(`${item} is not a synced repo (synced: ${Object.keys(repos).join(", ") || "none"})`);
      delete repos[name];
      this.tools.set("repos", { ...this.tools.get("repos")!, repos });
      this.say(`stopped syncing repo ${name} (the clone stays where it is)`);
      if (repo.secrets.length) {
        this.say(`  saved copies stay in ${HOME}/.local/state/42space/secrets/${name}; delete them when no longer needed`);
      }
      this.commit(`stop syncing repo ${name}`);
      return this.sync({ quiet: true });
    }
    const set = PACKAGE_SETS[kind];
    if (set && item !== undefined) {
      const tool = this.tools.get(set);
      const found = tool?.packages?.find((entry) => entry.toLowerCase() === item.toLowerCase());
      if (!tool || !found) throw new Failure(`${item} is not managed (see \`42space status\`)`);
      this.tools.set(set, { ...tool, packages: tool.packages!.filter((entry) => entry !== found) });
      this.say(`removed ${found} from ${set} (installed files stay until reinstall)`);
    } else if (this.tools.delete(target)) {
      this.here.receipts.delete(target);
      this.say(`removed ${target} (files stay until \`42space gc\`)`);
    } else {
      throw new Failure(`${target} is not managed (see \`42space status\`)`);
    }
    this.commit(`remove ${target}`);
    return this.sync({ quiet: true });
  }

  private upgrade(words: string[]): number {
    const { positional, values } = parse("upgrade", words);
    this.check();
    const names = positional.length ? positional : this.specs().map(({ name }) => name);
    const to = values["--to"];
    if (to && names.length !== 1) throw new Failure("--to needs exactly one tool");
    const unknown = names.filter((name) => !this.tools.has(name));
    if (unknown.length) throw new Failure(`not managed: ${unknown.join(", ")}`);
    const changes: string[] = [];
    for (const name of names) {
      const tool = this.tools.get(name)!;
      const line = `  ${name.padEnd(16)} `;
      if (tool.version) {
        if (!positional.length && !(name in CATALOG)) continue;
        if (!to && !(name in CATALOG)) {
          this.say(`${line}no known release feed for ${name}; pass --to <version>`);
          continue;
        }
        const version = to ?? CATALOG[name].latest(tool.version);
        if (version === tool.version) {
          this.say(`${line}already at ${version}`);
          continue;
        }
        try {
          this.pin(tool, version);
        } catch (problem) {
          this.say(line + (problem as Error).message);
          continue;
        }
        this.tools.set(name, { ...tool, version, previous: tool.version });
        this.say(`${line}${tool.version} → ${version}`);
        changes.push(`${name} ${tool.version} → ${version}`);
      } else if (tool.packages) {
        this.here.receipts.delete(name);
        this.locked = "";
        this.say(`${line}unpinned packages will move to their newest versions`);
        changes.push(`${name} to latest`);
      } else if (positional.length) {
        this.say(`${line}${tool.strategy} recipes are upgraded by editing them`);
      }
    }
    if (!changes.length) return 0;
    this.commit(`upgrade ${changes.join(", ")}`);
    return this.sync();
  }

  private rollback(words: string[]): number {
    const name = parse("rollback", words).positional[0];
    const tool = this.tools.get(name);
    if (!tool) throw new Failure(`${name} is not managed`);
    if (!tool.version) {
      throw new Failure(
        "rollback works for downloaded tools; package sets and scripts are versioned in the env repo's git history",
      );
    }
    const { version, previous } = tool;
    if (!previous) throw new Failure(`no previous version recorded for ${name}`);
    this.tools.set(name, { ...tool, version: previous, previous: version });
    this.say(`rolled back ${name} ${version} → ${previous}`);
    this.commit(`rollback ${name} to ${previous}`);
    return this.sync();
  }

  // Looking at this computer

  private homeUsed(): number {
    return 324 * 1024 + this.caches.reduce((sum, { size }) => sum + size, 0);
  }

  private status(): number {
    const { files, lastSync } = this.here;
    const free = 5.8 * 2 ** 30 - [...files.values()].reduce((sum, size) => sum + size, 0);
    const used = this.homeUsed();
    const pending = this.unpushed().length;
    this.say(
      "42space status",
      `machine    ${this.host} (fedora 44, x86_64)`,
      `goinfre    ${ROOT} (${bytes(free)} free)`,
      `manifest   ${this.upToDate ? "up to date" : "out of date: run `42space sync`"}`,
    );
    if (lastSync) {
      const at = new Date(lastSync.at).toISOString().replace(/\.\d+/, "");
      this.say(`last sync  ${at} ok=${lastSync.ok} failed=0 offline=0`);
    }
    this.say(
      `HOME       ${bytes(used)} / ${bytes(HOME_SIZE)} (${Math.round((used / HOME_SIZE) * 100)}%)`,
      `remote     ${this.remote ?? "none"}`,
    );
    if (pending) this.say(`repo       ${plural(pending, "commit")} not pushed (42space remote status)`);
    this.check();
    if (!this.tools.size) {
      this.say("", "no tools managed yet: try `42space add node@22.11.0` or `42space add npm:typescript`");
      return 0;
    }
    this.say("");
    for (const tool of this.specs()) {
      const reason = this.reason(tool);
      const state = !reason ? "installed" : reason === "not installed" ? "missing" : "outdated";
      const contents =
        tool.version ?? (tool.packages ?? tool.versions ?? Object.keys(tool.repos ?? {})).join(", ");
      this.say(`  ${tool.name.padEnd(16)} ${state.padEnd(12)} ${tool.strategy.padEnd(12)} ${contents}`);
    }
    if (this.tools.has("vscode-extensions")) this.say("", "VS Code channels and profiles: 42space vscode");
    return 0;
  }

  private doctor(): number {
    const broken = this.broken();
    const { receipts } = this.here;
    const used = this.homeUsed();
    const pending = this.unpushed().length;
    const lines: [mark: string, name: string, detail: string][] = [
      ["✓", "goinfre", GOINFRE],
      broken ? ["✗", "manifest", broken] : ["✓", "manifest", `${this.tools.size} tool(s) in ${REPO}/tools.d`],
      this.upToDate
        ? ["✓", "machine", `${this.host} up to date`]
        : this.here.lastSync
          ? ["!", "machine", "behind the manifest; run `42space sync`"]
          : ["!", "machine", "never synced on this machine; run `42space sync`"],
      ["✓", "launcher", `${HOME}/.local/bin/42space`],
      ["✓", "shell", ".zshrc: integrated"],
      ["✓", "HOME", `${Math.round((used / HOME_SIZE) * 100)}% used (${(used / 2 ** 30).toFixed(1)}G of 4.5G)`],
      ...(broken ? [] : this.specs())
        .filter(({ name }) => !receipts.has(name))
        .map(({ name }): [string, string, string] => ["!", "tool", `${name}: not installed on this machine`]),
    ];
    const extensions = this.tools.get("vscode-extensions")?.packages?.length;
    if (extensions) lines.push(["✓", "vscode", `${extensions} extension(s), CLI /usr/bin/code`]);
    lines.push(this.remote ? ["✓", "remote", this.remote] : ["!", "remote", "no git remote (42space remote set <url>)"]);
    if (pending) {
      lines.push([
        "!",
        "repo",
        `${plural(pending, "commit")} not pushed; other machines do not see them yet (42space remote status)`,
      ]);
    }
    const marks = lines.map(([mark]) => mark);
    this.say(
      "42space doctor",
      "",
      ...lines.map(([mark, name, detail]) => `${mark} ${name.padEnd(13)} ${detail}`),
      "",
      marks.includes("✗") ? "Some checks failed." : marks.includes("!") ? "Some warnings." : "Everything looks good.",
    );
    return marks.includes("✗") ? 1 : 0;
  }

  private scan(): number {
    this.spent += 0.4;
    const before = new Set(this.findings.map(({ id }) => id));
    const repos = this.tools.get("repos")?.repos ?? {};
    const byHand = this.host === HOSTS[0] && !this.tools.get("npm-globals")?.packages?.includes("prettier");
    this.findings = [
      ...(byHand ? [PRETTIER] : []),
      ...[...this.here.clones].filter((name) => !repos[name]).map(unsynced),
    ].filter(({ id }) => !this.ignored.has(id));
    const total = this.findings.length;
    const fresh = this.findings.filter(({ id }) => !before.has(id)).length;
    this.say(
      total ? `${total} candidate(s) to review (${fresh} new); run 42space review` : "nothing untracked found",
    );
    return 0;
  }

  private review({ flags }: Args): number {
    if (!this.findings.length) {
      this.say("nothing to review (run `42space scan` to look again)");
      return 0;
    }
    if (flags.has("--yes")) {
      const failed = this.findings.filter((finding) => !this.accept(finding));
      const accepted = this.findings.length - failed.length;
      this.findings = failed;
      const tally = [accepted && `${accepted} accepted`, failed.length && `${failed.length} failed`];
      this.say("", `review: ${tally.filter(Boolean).join(", ")}`);
      return accepted ? this.sync() : 1;
    }
    this.say(`${this.findings.length} finding(s) to review`);
    for (const { id, summary, target, hint } of this.findings) {
      this.say(`• ${summary} [${id}]`, `    → 42space add ${target}`);
      if (hint) this.say(`    ${hint}`);
    }
    if (!flags.has("--list")) {
      this.say("", "run `42space review` in a terminal to decide, or `42space review --yes` to accept the fixes");
    }
    return 0;
  }

  private gc(dryRun: boolean): number {
    this.check();
    const { files } = this.here;
    const keep = new Set<string>();
    for (const tool of this.tools.values()) {
      for (const version of [tool.version, tool.previous]) {
        if (version) keep.add(this.folder(tool, version)).add(this.download(tool, version));
      }
    }
    const unused = [...files].filter(([path]) => /\/(downloads|tools\/[^/]+)\/[^/]+$/.test(path) && !keep.has(path));
    unused.sort(([a], [b]) => Number(a.includes("/downloads/")) - Number(b.includes("/downloads/")) || (a < b ? -1 : 1));
    let total = 0;
    for (const [path, size] of unused) {
      total += size;
      this.say(`  ${dryRun ? "would remove" : "removed"} ${path} ${bytes(size)}`);
      if (!dryRun) files.delete(path);
    }
    this.say(`${bytes(total)} ${dryRun ? "reclaimable" : "reclaimed"}`);
    return 0;
  }

  private clean(dryRun: boolean): number {
    if (!this.caches.length) {
      this.say("no browser caches found");
      return 0;
    }
    const total = this.caches.reduce((sum, { size }) => sum + size, 0);
    this.say(`browser caches${dryRun ? " (dry run)" : ""}`);
    for (const { name, path, size } of this.caches) {
      this.say(`  ${name.padEnd(10)} ${bytes(size).padStart(9)}  closed`, `      ${bytes(size).padStart(9)}  ${path}`);
    }
    this.say("", dryRun ? `would free ${bytes(total)}; run \`42space clean browsers\` to clear it` : `freed ${bytes(total)}`);
    if (!dryRun) {
      this.caches = [];
      this.spent += 0.2;
    }
    return 0;
  }

  private quota(top: number): number {
    const used = this.homeUsed();
    const caches = this.caches.reduce((sum, { size }) => sum + size, 0);
    this.say(`HOME ${bytes(used)} / ${bytes(HOME_SIZE)} (${Math.round((used / HOME_SIZE) * 100)}%)`);
    if (caches) {
      this.say(
        "",
        "reclaimable",
        `  ${bytes(caches).padStart(7)}  ${"cache".padEnd(13)} ~/.cache`,
        "           42space relocate ~/.cache --class cache",
        "",
        `  caches ${bytes(caches)} (safe), reinstallable 0B`,
      );
    }
    if (top) {
      const entries: [number, string][] = [
        [caches, "~/.cache"],
        [39.4 * 1024, "~/.config"],
        [7 * 1024, "~/.local"],
        [201, "~/.gitconfig"],
        [177, "~/.zshrc"],
        [53, "~/.vscode"],
      ];
      this.say("", `largest entries in HOME (top ${top})`);
      for (const [size, path] of entries.filter(([size]) => size).slice(0, top)) {
        this.say(`  ${bytes(size).padStart(7)}  ${path}`);
      }
    }
    return 0;
  }

  private relocate({ positional: [path], values }: Args): number {
    const kind = values["--class"];
    const target = path.replace(/^~/, HOME);
    if (kind !== "cache" || target !== `${HOME}/.cache`) return this.missing(`relocate ${path} --class ${kind}`);
    if (this.tools.has("relocations")) throw new Failure(`${target} is already a symlink`);
    this.caches = [];
    this.tools.set("relocations", { name: "relocations", strategy: "link", links: ["~/.cache"] });
    this.say(
      `relocated ~/.cache → ${ROOT}/relocated/.cache`,
      "every machine now recreates the target; the symlink lives in HOME",
    );
    this.commit("relocate ~/.cache");
    return this.sync({ quiet: true });
  }

  private repos(): number {
    this.check();
    const entries = Object.entries(this.tools.get("repos")?.repos ?? {});
    if (!entries.length) {
      this.say(
        "no repos synced yet",
        "  42space add repo:<path>          sync a git repo in goinfre (remote + secret files)",
        "  42space scan && 42space review   find the repos in goinfre",
      );
      return 0;
    }
    const width = Math.max(...entries.map(([name]) => name.length)) + 2;
    let missing = false;
    this.say(`synced repos (${entries.length})`);
    for (const [name, { remote, secrets }] of entries) {
      const here = this.here.clones.has(name);
      missing ||= !here;
      const count = secrets.length ? plural(secrets.length, "secret file") : "no secrets";
      this.say(
        `  ${name.padEnd(width)}${count.padEnd(17)}${here ? "✓ in place" : "✗ not cloned here"}`,
        `  ${" ".repeat(width)}{goinfre}/${name} ← ${remote}`,
      );
    }
    if (missing) this.say("", "run `42space sync` to clone missing repos and link their secrets");
    return 0;
  }

  private vscode(words: string[]): number {
    const { positional, flags } = parse("vscode", words);
    this.check();
    const tool = this.tools.get("vscode-extensions");
    const extensions = tool?.packages ?? [];
    if (positional[0] === "profiles") {
      this.say(
        "VS Code profiles",
        `  ${"Default".padEnd(20)}${plural(extensions.length, "managed extension")}`,
        "  no named profiles found in ~/.config/Code (or VSCodium); create one in VS Code first",
      );
      return 0;
    }
    if (!extensions.length) {
      this.say("no VS Code extensions managed yet");
      if (positional[0] !== "repair") {
        this.say(
          "  42space add vscode:<publisher.name>   track one extension",
          "  42space scan && 42space review        adopt everything in ~/.vscode/extensions",
        );
      }
      return 0;
    }
    const missing = extensions.filter((extension) => !this.hasExtension(packageName(extension)));
    if (positional[0] === "repair") {
      if (!missing.length) {
        this.say("VS Code extensions: nothing to repair");
        return 0;
      }
      this.say(`VS Code extensions to repair (${missing.length})`);
      for (const extension of missing) this.say(`  ${extension.padEnd(44)} Default  not installed`);
      if (flags.has("--dry-run")) {
        this.say("dry run: nothing changed; run `42space vscode repair` to repair them");
        return 0;
      }
      this.place(tool!);
      this.spent += SECONDS["vscode-ext"];
      this.say(`repaired ${missing.length} extension(s)`);
      return 0;
    }
    const rows = extensions.map((extension) => {
      const name = packageName(extension);
      const channel = { true: "pre-release", false: "stable" }[String(tool!.preRelease?.[name])] ?? "default";
      const state = this.hasExtension(name) ? "✓ installed" : "✗ not installed (Default)";
      return [name, extensionVersion(extension), channel, "Default", state];
    });
    const widths = [0, 1, 2, 3].map((column) => Math.max(...rows.map((row) => row[column].length), column === 2 ? 11 : 0) + 2);
    this.say(`VS Code extensions (${extensions.length} managed)`);
    for (const row of rows) this.say(`  ${row.map((cell, column) => cell.padEnd(widths[column] ?? 0)).join("")}`);
    return 0;
  }

  // History, variables and the remote

  private commandJournal({ positional, values }: Args): number {
    if (positional[0] === "clear") {
      this.journal = [];
      this.say("journal cleared");
      return 0;
    }
    const count = Number(values["-n"] ?? 20);
    if (count < 1) throw new Failure("-n must be at least 1");
    if (!this.journal.length) {
      this.say("journal is empty (install-like commands appear here once the shell hook sees them)");
      return 0;
    }
    for (const { at, command, folder } of this.journal.slice(-count)) {
      this.say(`${new Date(at).toISOString().slice(0, 16).replace("T", " ")} ${command}`, `${" ".repeat(17)}in ${folder}`);
    }
    return 0;
  }

  private log({ values, flags }: Args): number {
    if (flags.has("--patch")) return this.missing("log --patch");
    const count = Number(values["-n"] ?? 20);
    if (count < 0) throw new Failure("-n must be 0 (everything) or more");
    const pending = this.unpushed();
    for (const commit of [...this.commits].reverse().slice(0, count || undefined)) {
      const mark = pending.includes(commit) ? "↑" : " ";
      this.say(`${mark} ${commit.sha} ${ago(this.now - commit.at).padStart(14)}  ${commit.subject}`);
    }
    if (pending.length) this.say("", `↑ ${pending.length} not pushed yet: 42space remote push`);
    return 0;
  }

  private environment(command: "env" | "path", words: string[]): number {
    const [action, value] = parse(command, words).positional;
    if (command === "path") {
      if (action === "list") {
        this.say(...(this.path.length ? this.path : ["no managed PATH entries yet: 42space path add <dir>"]));
        return 0;
      }
      if (!value) throw new Failure(`usage: 42space path ${action} <dir>`);
      if (action === "remove" && !this.path.includes(value)) {
        throw new Failure(`${value} is not a managed PATH entry (see \`42space path list\`)`);
      }
      this.path = this.path.filter((entry) => entry !== value);
      if (action === "add") this.path.push(value);
      this.commit(`path ${action} ${value}`);
      return this.sync({ quiet: true });
    }
    if (action === "list") {
      const lines = [...[...this.env].map(([key, text]) => `${key}=${text}`), ...this.path.map((entry) => `PATH+=${entry}`)];
      this.say(...(lines.length ? lines : ["no managed variables yet: 42space env set KEY=VALUE"]));
      return 0;
    }
    const [key, text] = (value ?? "").split(/=(.*)/s);
    if (action === "set") {
      if (!key || text === undefined) throw new Failure("usage: 42space env set KEY=VALUE");
      if (!/^[A-Za-z_]\w*$/.test(key) || key === "PATH") {
        throw new Failure(`invalid variable name '${key}' (use \`42space path add\` for PATH)`);
      }
      this.env.set(key, text);
    } else {
      if (!value) throw new Failure("usage: 42space env unset KEY");
      if (!this.env.delete(value)) {
        throw new Failure(`${value} is not a managed variable (managed: ${sorted(this.env.keys()).join(", ") || "none"})`);
      }
    }
    this.commit(`env ${action} ${key}`);
    return this.sync({ quiet: true });
  }

  private remotes(words: string[]): number {
    const [action, value] = parse("remote", words).positional;
    const pending = this.unpushed();
    if (action === "auto-commit" || action === "auto-push") return this.toggle(action, value);
    if (action === "show") {
      this.say(this.remote ?? "no remote configured");
    } else if (action === "set") {
      if (!value) throw new Failure("usage: 42space remote set <git-url>");
      if (value !== this.remote) for (const commit of this.commits) commit.pushed = false;
      this.remote = value;
      this.say(`remote set ${value} (run \`42space remote push\`)`);
    } else if (action === "push") {
      for (const commit of this.commits) commit.pushed = true;
      this.spent += 0.8;
      this.say("pushed");
    } else if (action === "pull") {
      this.spent += 0.6;
      this.say("pulled (run `42space sync` to apply)");
    } else {
      this.say(
        `repo         ${REPO}`,
        `remote       ${this.remote ?? "none (42space remote set <git-url>)"}`,
        `auto-commit  ${this.autoCommit ? "on" : "off"}`,
        `auto-push    ${this.autoPush ? "on" : "off"}`,
        "",
      );
      if (!pending.length) {
        this.say(`everything is committed${this.remote ? " and pushed" : ""}`);
        return 0;
      }
      this.say(`${pending.length} commit(s) not pushed`);
      for (const { sha, subject } of pending.slice(0, 10)) this.say(`  ↑ ${sha} ${subject}`);
      if (pending.length > 10) this.say(`  … and ${pending.length - 10} more (42space log)`);
      this.say("", "hint: send them with `42space remote push`");
    }
    return 0;
  }

  private toggle(setting: "auto-commit" | "auto-push", value?: string): number {
    const key = setting === "auto-commit" ? "autoCommit" : "autoPush";
    if (value === undefined) {
      this.say(`${setting}: ${this[key] ? "on" : "off"}`);
      return 0;
    }
    if (value !== "on" && value !== "off") throw new Failure(`usage: 42space remote ${setting} on|off`);
    if (this[key] === (value === "on")) {
      this.say(`${setting} is already ${value}`);
      return 0;
    }
    if (setting === "auto-commit") return this.missing("remote auto-commit off");
    this.say(`${setting} ${value} (saved in config.toml; applies on every machine)`);
    const pending = this.unpushed().length;
    this.commit(`turn ${setting} ${value}`);
    this[key] = value === "on";
    if (value === "on" && pending) {
      this.say(`hint: ${pending} earlier commit(s) are not pushed yet; send them with \`42space remote push\``);
    }
    return 0;
  }
}

function extensionVersion(extension: string): string {
  return extension.split("@")[1] ?? EXTENSIONS[packageName(extension)] ?? "latest";
}

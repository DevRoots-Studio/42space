import { type Finding, type Item, Machine } from "./machine.ts";

/**
 * The console itself: what is selected, what ran, what is being typed, and what each key does.
 * It follows apps/cli/src/space42/cli/tui.py, so a key does here what it does in the real one.
 */

export type Outcome = { argv: string[]; code: number; output: string; seconds: number; at: string };
export type Level = "info" | "ok" | "error";

/** Each panel, and the command it shows. The others are drawn from the state of the machine. */
export const PANELS: { title: string; argv?: string[] }[] = [
  { title: "Overview", argv: ["status"] },
  { title: "Doctor", argv: ["doctor"] },
  { title: "Inbox" },
  { title: "Tools" },
  { title: "Repos" },
  { title: "VS Code" },
  { title: "Journal", argv: ["journal"] },
  { title: "Storage", argv: ["quota", "--top", "8"] },
  { title: "Remote", argv: ["remote", "status"] },
  { title: "Activity" },
  { title: "Help" },
];
const ITEM_PANELS = new Set(["Tools", "Repos", "VS Code"]);
const COMMANDS = new Set(
  "sync status doctor init enable disable tui add scan review journal recipe quota relocate upgrade rollback remove clean gc repos vscode env path shell migrate log remote".split(
    " ",
  ),
);
const READ_ONLY = new Set(["status", "doctor", "repos", "vscode", "journal", "quota", "log", "scan", "remote"]);
const ALWAYS_ASKS = new Set([
  "sync",
  "gc",
  "clean",
  "upgrade",
  "rollback",
  "remove",
  "relocate",
  "disable",
  "migrate",
]);
const ASKS_FOR: Record<string, string[]> = {
  recipe: ["approve"],
  journal: ["clear"],
  vscode: ["repair"],
  shell: ["install", "uninstall"],
  env: ["set", "unset", "add", "remove"],
  path: ["set", "unset", "add", "remove"],
  remote: ["set", "push", "pull"],
};
const PREFILL: Record<string, string> = { a: "add ", x: "remove ", u: "upgrade ", b: "rollback " };
const PAGE = 10;

/** True for commands that change the machine or the setup in HOME. */
function needsConfirmation(argv: string[]): boolean {
  const [command, action] = argv;
  if (!command || argv.includes("--dry-run") || argv.includes("--list")) return false;
  if (command === "review") return argv.includes("--yes");
  return ALWAYS_ASKS.has(command) || !!ASKS_FOR[command]?.includes(action);
}

/** Split a typed line the way a shell does. Returns nothing when a quote is left open. */
function split(line: string): string[] | undefined {
  const words = line.match(/(?:[^\s"']|"[^"]*"|'[^']*')+|["']/g) ?? [];
  if (words.some((word) => /^["']$/.test(word))) return undefined;
  return words.map((word) => word.replace(/"([^"]*)"|'([^']*)'/g, "$1$2"));
}

const quote = (word: string) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${word}'`);
export const commandLine = (argv: string[]) => ["42space", ...argv.map(quote)].join(" ");

export class Session {
  /** Changes whenever there is something new to draw. */
  version = 0;
  machine: Machine;
  panel = 0;
  cursor = 0;
  /** An item is open: its keys act on it. */
  detail = false;
  /** The output of the last command covers a panel that has rows of its own. */
  covered = false;
  shown?: Outcome;
  history: Outcome[] = [];
  mode: "browse" | "input" | "confirm" = "browse";
  buffer = "";
  message = "";
  level: Level = "info";
  busy = false;
  running = true;

  private asking: string[] = [];
  private typed: string[] = [];
  private cache = new Map<string, Outcome>();
  private listeners = new Set<() => void>();
  private timer?: ReturnType<typeof setTimeout>;

  constructor(machine = new Machine()) {
    this.machine = machine;
    this.store(["status"], this.machine.run(["status"]));
    this.say("");
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getVersion = () => this.version;

  get title(): string {
    return PANELS[this.panel].title;
  }

  get items(): Item[] {
    return ITEM_PANELS.has(this.title) ? this.machine.items(this.title) : [];
  }

  /** What the large panel draws. */
  get view(): "output" | "items" | "inbox" | "activity" | "help" {
    if (this.covered || PANELS[this.panel].argv) return "output";
    if (ITEM_PANELS.has(this.title)) return "items";
    return this.title === "Inbox" ? "inbox" : this.title === "Activity" ? "activity" : "help";
  }

  private get rowCount(): number {
    if (this.title === "Inbox") return this.machine.findings.length;
    return this.title === "Activity" ? this.history.length : this.items.length;
  }

  /** The keys that do something right now, for the bottom line. */
  get keys(): { key: string; shown?: string; label: string }[] {
    const help = { key: "?", label: "help" };
    const quit = { key: "q", label: "quit" };
    const command = { key: ":", label: "command" };
    if (this.mode === "input") {
      return [
        { key: "ENTER", shown: "Enter", label: "run" },
        { key: "ESC", shown: "Esc", label: "cancel" },
        { key: "UP", shown: "↑", label: "last command" },
      ];
    }
    if (this.mode === "confirm") {
      return [
        { key: "y", label: "yes" },
        { key: "n", label: "no" },
      ];
    }
    if (this.covered) return [{ key: "ESC", shown: "Esc", label: "back" }, command, help, quit];
    if (this.detail) return [{ key: "ESC", shown: "Esc", label: "back" }, ...(this.items[this.cursor]?.actions ?? [])];
    if (this.title === "Inbox") {
      return [
        { key: "ENTER", shown: "⏎", label: "accept" },
        { key: "d", label: "done" },
        { key: "i", label: "ignore" },
        { key: "c", label: "scan" },
        help,
        quit,
      ];
    }
    if (this.title === "Activity") return [{ key: "ENTER", shown: "⏎", label: "show output" }, command, help, quit];
    if (ITEM_PANELS.has(this.title)) return [{ key: "ENTER", shown: "⏎", label: "open" }, command, help, quit];
    return [command, { key: "s", label: "sync" }, { key: "C", label: "clean caches" }, help, quit];
  }

  press(key: string) {
    if (this.busy) return;
    if (!this.running) {
      if (key === "ENTER") this.restart(this.machine);
      return;
    }
    if (this.mode === "input") this.type(key);
    else if (this.mode === "confirm") this.answer(key === "y" || key === "Y");
    else this.browse(key);
    this.changed();
  }

  select(panel: number) {
    if (this.busy) return;
    this.leaveInput();
    this.panel = (panel + PANELS.length) % PANELS.length;
    this.cursor = 0;
    this.detail = this.covered = false;
    this.say("");
    if (PANELS[this.panel].argv) this.refresh(false);
    this.changed();
  }

  /** A click on a row opens it. In the inbox it only chooses it, because Enter decides there. */
  point(row: number) {
    if (this.busy) return;
    this.leaveInput();
    this.say("");
    this.cursor = row;
    if (this.view !== "inbox") this.act();
    this.changed();
  }

  setBuffer(text: string) {
    this.buffer = text;
    this.changed();
  }

  /** Type a command on the command line, letter by letter unless told not to, and run it. */
  demonstrate(line: string, instantly: boolean) {
    if (this.busy) return;
    this.running = true;
    this.detail = false;
    this.openInput(instantly ? line : "");
    this.busy = !instantly;
    const next = () => {
      if (this.buffer.length < line.length) {
        this.buffer = line.slice(0, this.buffer.length + 1);
        this.timer = setTimeout(next, this.buffer === line ? 260 : 24);
      } else {
        this.busy = false;
        this.type("ENTER");
      }
      this.changed();
    };
    next();
  }

  /** Sit down at the other computer with the same account. */
  move() {
    if (this.busy) return;
    const host = this.machine.move();
    this.cache.clear();
    this.running = true;
    this.select(0);
    if (this.machine.upToDate) this.say(`you are on ${host}, and everything is here`);
    else this.say(`you are on ${host} now. HOME came along, goinfre did not: press s to sync`);
    this.changed();
  }

  /** Open the console again, on the same machine or on a new one. */
  restart(machine?: Machine) {
    clearTimeout(this.timer);
    const { version, listeners, subscribe, getVersion } = this;
    Object.assign(this, new Session(machine), { version, listeners, subscribe, getVersion });
    this.changed();
  }

  private changed() {
    this.version++;
    for (const listener of this.listeners) listener();
  }

  private say(message: string, level: Level = "info") {
    this.message = message;
    this.level = level;
  }

  private store(argv: string[], result: { code: number; output: string; seconds: number }) {
    const outcome = { ...result, argv, at: new Date(this.machine.now).toISOString().slice(11, 19) };
    this.history = [outcome, ...this.history].slice(0, 200);
    this.shown = outcome;
    if (!READ_ONLY.has(argv[0]) || needsConfirmation(argv)) this.cache.clear();
    const key = argv.join(" ");
    if (PANELS.some((panel) => panel.argv?.join(" ") === key)) this.cache.set(key, outcome);
    if (this.cursor >= this.rowCount) {
      this.cursor = Math.max(0, this.rowCount - 1);
      this.detail = false;
    }
    const command = commandLine(argv);
    if (outcome.code === 0) this.say(`ok · ${command} · ${outcome.seconds.toFixed(1)}s`, "ok");
    else {
      const first = outcome.output.split("\n").find((line) => line.trim()) ?? "";
      this.say(`exit ${outcome.code} · ${command} · ${first.slice(0, 120)}`, "error");
    }
  }

  /** Run something, and take a moment over it when the real one would take seconds. */
  private start(argv: string[], message: string, action: () => { code: number; output: string; seconds: number }) {
    const result = action();
    if (result.seconds < 0.2) {
      this.store(argv, result);
      return;
    }
    this.busy = true;
    this.say(message);
    this.timer = setTimeout(
      () => {
        this.busy = false;
        this.store(argv, result);
        this.changed();
      },
      Math.min(1500, 300 + result.seconds * 220),
    );
  }

  private execute(argv: string[]) {
    const [command] = argv;
    if (!command) return this.say("type a command, for example: status", "error");
    if (command === "tui") return this.say("the console is already open", "error");
    if (!COMMANDS.has(command) && !["--help", "-h", "--version"].includes(command)) {
      return this.say(`unknown command '${command}' (see \`42space --help\`)`, "error");
    }
    // Rows stay in view while you work on them. Anywhere else the output is what you came for.
    const onRows = this.detail || (this.title === "Inbox" && command === "scan");
    this.covered = !PANELS[this.panel].argv && !onRows;
    this.start(argv, `running ${commandLine(argv)} …`, () => this.machine.run(argv));
  }

  private run(argv: string[]) {
    if (!needsConfirmation(argv)) return this.execute(argv);
    this.mode = "confirm";
    this.asking = argv;
    this.say(`run \`${commandLine(argv)}\`? [y/N]`);
  }

  private answer(yes: boolean) {
    this.mode = "browse";
    if (yes) this.execute(this.asking);
    else this.say("cancelled");
  }

  private refresh(force: boolean) {
    const { argv } = PANELS[this.panel];
    if (!argv) return;
    const cached = this.cache.get(argv.join(" "));
    if (cached && !force) this.shown = cached;
    else this.execute(argv);
  }

  private openInput(text = "") {
    this.mode = "input";
    this.buffer = text;
    this.say("type a command, Enter to run, Esc to cancel");
  }

  private leaveInput() {
    this.mode = "browse";
    this.buffer = "";
  }

  private type(key: string) {
    if (key === "ESC") {
      this.leaveInput();
      this.say("cancelled");
    } else if (key === "UP") {
      this.buffer = this.typed.at(-1) ?? this.buffer;
    } else if (key === "ENTER") {
      const line = this.buffer.trim();
      this.leaveInput();
      this.say("");
      if (!line) return;
      const words = split(line);
      if (!words) return this.say("could not read that: No closing quotation", "error");
      this.typed.push(line);
      this.detail = false;
      this.run(words[0] === "42space" ? words.slice(1) : words);
    }
  }

  private browse(key: string) {
    if (this.covered && (key === "ESC" || key === "BACK" || key === "ENTER")) {
      this.covered = false;
      return;
    }
    if (this.detail) {
      if (key === "ESC" || key === "BACK" || key === "ENTER") {
        this.detail = false;
        return;
      }
      const action = this.items[this.cursor]?.actions.find((entry) => entry.key === key);
      if (action) return this.run(action.argv);
    }
    if (key in PREFILL) return this.openInput(PREFILL[key]);
    switch (key) {
      case "q":
        this.running = false;
        return;
      case "LEFT":
      case "[":
        return this.select(this.panel - 1);
      case "RIGHT":
      case "]":
        return this.select(this.panel + 1);
      case "UP":
      case "k":
        return this.step(-1);
      case "DOWN":
      case "j":
        return this.step(1);
      case "PGUP":
        return this.step(-PAGE);
      case "PGDN":
        return this.step(PAGE);
      case "ENTER":
        return this.act();
      case "r":
        return this.refresh(true);
      case ":":
      case "/":
        return this.openInput();
      case "s":
        return this.run(["sync"]);
      case "S":
        return this.execute(["sync", "--dry-run"]);
      case "c":
        return this.execute(["scan"]);
      case "g":
        return this.execute(["gc", "--dry-run"]);
      case "G":
        return this.run(["gc"]);
      case "C":
        return this.execute(["clean", "browsers", "--dry-run"]);
      case "i":
        return this.title === "Inbox" ? this.decide("ignore") : undefined;
      case "d":
        return this.title === "Inbox" ? this.decide("done") : this.open("Doctor");
      case "h":
        return this.open("Activity");
      case "v":
        return this.open("Inbox");
      case "t":
        return this.open("Tools");
      case "?":
        return this.open("Help");
    }
  }

  open(title: string) {
    this.select(PANELS.findIndex((panel) => panel.title === title));
  }

  private step(lines: number) {
    this.cursor = Math.min(Math.max(0, this.cursor + lines), Math.max(0, this.rowCount - 1));
  }

  private act() {
    if (this.title === "Inbox") return this.decide("accept");
    if (this.title === "Activity") {
      const outcome = this.history[this.cursor];
      if (!outcome) return;
      this.shown = outcome;
      this.covered = true;
      this.say(`showing: ${commandLine(outcome.argv)}`);
    } else if (ITEM_PANELS.has(this.title)) {
      if (!this.items.length) return;
      this.detail = true;
      this.say("the keys below act on this item · Esc goes back");
    } else this.refresh(true);
  }

  private decide(choice: "accept" | "done" | "ignore") {
    const finding: Finding | undefined = this.machine.findings[this.cursor];
    if (!finding) return this.say("nothing selected");
    this.start(["review", choice, finding.id], `${choice} · ${finding.summary}…`, () =>
      this.machine.decide(finding, choice),
    );
  }
}

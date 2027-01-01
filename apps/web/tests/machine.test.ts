import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Machine } from "../src/components/home/console/machine.ts";

/**
 * The files in recordings/ hold what the real 42space printed on a test machine.
 * The copy on the home page must print the same, command by command.
 * Only what differs on every run is left out of the comparison: hashes, times and sizes of HOME.
 */
const same = (text: string) =>
  text
    .replace(/\b[0-9a-f]{64}\b/g, "<sum>")
    .replace(/\b[0-9a-f]{7}\b/g, "<sha>")
    .replace(/\(\d+\.\d+s\)/g, "(<time>)")
    .replace(/ *\d+ (second|day)s? ago/g, " <when>")
    .replace(/^last sync +\S+/m, "last sync <when>")
    .replace(/^HOME .*/m, "HOME <size>")
    .replace(/\(\S+ free\)/, "(<size> free)");

function replay(name: string, machine: Machine) {
  const text = readFileSync(new URL(`recordings/${name}.txt`, import.meta.url), "utf8").replaceAll("\r\n", "\n");
  for (const [, command, output, code] of text.matchAll(/^\$ 42space (.*)\n([\s\S]*?)\n?\[exit (\d+)\]$/gm)) {
    const result = machine.run(command.split(" "));
    assert.equal(same(result.output), same(output), `42space ${command}`);
    assert.equal(result.code, Number(code), `exit code of 42space ${command}`);
  }
}

test("the first day: add tools, a project and a remote, then change them", () => {
  replay("first-day", new Machine("empty"));
});

test("Go, Neovim, Ruff and Python: upgrade, roll back, remove, collect", () => {
  replay("tools", new Machine("empty"));
});

test("clear caches, accept what was found, break the setup", () => {
  const machine = new Machine();
  machine.run(["remove", "vscode:esbenp.prettier-vscode"]);
  replay("clean-up", machine);
});

test("another computer starts empty and sync fills it", () => {
  const machine = new Machine("empty");
  const jq = "https://github.com/jqlang/jq/releases/download/jq-1.7.1/jq-linux-amd64";
  for (const line of [
    "add node@22.11.0",
    "add npm:typescript",
    `add jq@1.7.1 --binary --url ${jq}`,
    "add repo:/goinfre/student/myproject",
    "add vscode:ms-python.python",
  ]) {
    assert.equal(machine.run(line.split(" ")).code, 0, line);
  }
  machine.move();
  replay("another-computer", machine);
});

test("each computer keeps what was installed on it", () => {
  const machine = new Machine();
  assert.equal(machine.upToDate, true);
  machine.move();
  assert.equal(machine.upToDate, false);
  machine.run(["sync"]);
  machine.run(["add", "uv:ruff"]);
  machine.move();
  assert.match(machine.run(["status"]).output, /uv-tools +missing/);
  machine.run(["sync"]);
  assert.equal(machine.upToDate, true);
});

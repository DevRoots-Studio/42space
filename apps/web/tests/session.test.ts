import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Session } from "../src/components/home/console/session.ts";

/** Press keys; a word in capitals is one key. Then wait for whatever they started. */
function press(t: TestContext, session: Session, ...keys: string[]) {
  for (const key of keys) {
    session.press(key);
    t.mock.timers.runAll();
  }
}

function open(t: TestContext) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  return new Session();
}

test("starts on the overview", (t) => {
  const session = open(t);
  assert.equal(session.title, "Overview");
  assert.match(session.shown?.output ?? "", /manifest +up to date/);
});

test("arrows walk through every panel and come back around", (t) => {
  const session = open(t);
  for (let step = 0; step < 11; step++) press(t, session, "RIGHT");
  assert.equal(session.title, "Overview");
  press(t, session, "LEFT");
  assert.equal(session.title, "Help");
});

test("asks before it changes the machine", (t) => {
  const session = open(t);
  press(t, session, "G");
  assert.equal(session.message, "run `42space gc`? [y/N]");
  press(t, session, "n");
  assert.equal(session.message, "cancelled");
  assert.equal(session.history.length, 1);
  press(t, session, "G", "y");
  assert.match(session.message, /^ok · 42space gc/);
});

test("opens a tool, upgrades it and rolls it back", (t) => {
  const session = open(t);
  press(t, session, "t", "DOWN", "ENTER", "u", "y");
  assert.equal(session.items[1].sub, "archive · 22.24.0");
  press(t, session, "b", "y");
  assert.equal(session.items[1].sub, "archive · 22.11.0");
  press(t, session, "ESC");
  assert.equal(session.detail, false);
});

test("the inbox accepts, ignores and finds again what was only marked as done", (t) => {
  const session = open(t);
  press(t, session, "v", "ENTER");
  assert.deepEqual(
    session.machine.findings.map(({ target }) => target),
    ["repo:/goinfre/student/libft"],
  );
  press(t, session, "d", "c");
  assert.equal(session.machine.findings.length, 1);
  press(t, session, "i", "c");
  assert.equal(session.machine.findings.length, 0);
  press(t, session, "ENTER");
  assert.equal(session.message, "nothing selected");
});

test("a typed command shows its output on any panel", (t) => {
  const session = open(t);
  press(t, session, "t", "ENTER", ":");
  session.setBuffer("42space env set GREETING='hello there'");
  press(t, session, "ENTER", "y");
  assert.equal(session.view, "output");
  press(t, session, ":", "UP");
  assert.equal(session.buffer, "42space env set GREETING='hello there'");
  press(t, session, "ESC", "ESC");
  assert.equal(session.view, "items");
  assert.match(session.machine.run(["env", "list"]).output, /^GREETING=hello there$/);
});

test("does not decide a finding that is out of sight", (t) => {
  const session = open(t);
  press(t, session, "v", "g", "i");
  assert.equal(session.view, "output");
  assert.equal(session.machine.findings.length, 2);
});

test("explains what it cannot run", (t) => {
  const session = open(t);
  for (const [line, message] of [
    ["tui", "the console is already open"],
    ["dance", "unknown command 'dance' (see `42space --help`)"],
    ["add 'node", "could not read that: No closing quotation"],
  ]) {
    press(t, session, ":");
    session.setBuffer(line);
    press(t, session, "ENTER");
    assert.equal(session.message, message);
  }
});

test("no command crashes it", (t) => {
  const session = open(t);
  const commands = "sync status doctor init enable disable add scan review journal recipe quota relocate upgrade rollback remove clean gc repos vscode env path shell migrate log remote";
  const endings = ["", " --help", " --nope", " x", " list", " set A=1", " node", " -n", " -n x", " repo:", " npm:", " vscode:", " @", " constructor", " --to"];
  for (const host of ["first", "second"]) {
    for (const command of commands.split(" ")) {
      for (const ending of endings) {
        press(t, session, ":");
        session.setBuffer(command + ending);
        press(t, session, "ENTER", "y");
        assert.ok(session.shown, `${command}${ending} on the ${host} computer`);
      }
    }
    session.move();
  }
});

test("quits and opens again with the same machine", (t) => {
  const session = open(t);
  press(t, session, ":");
  session.setBuffer("remove jq");
  press(t, session, "ENTER", "y", "q");
  assert.equal(session.running, false);
  press(t, session, "ENTER");
  assert.equal(session.running, true);
  assert.doesNotMatch(session.shown?.output ?? "", /jq/);
});

test("types a command by itself and runs it", (t) => {
  const session = open(t);
  session.demonstrate("add uv:ruff", false);
  t.mock.timers.runAll();
  for (let step = 0; step < 20; step++) t.mock.timers.runAll();
  assert.match(session.shown?.output ?? "", /✓ uv-tools +installed/);
});

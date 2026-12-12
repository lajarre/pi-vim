import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { visibleWidth } from "@earendil-works/pi-tui";

import {
  fitModeLabel,
  layoutBorderModeLabel,
  takeModeLabelSuffix,
} from "../mode-label.js";

// truncateToWidth appends an ANSI reset; strip it to compare visible text.
const ANSI_RESET = "\x1b[0m";
const visibleText = (s: string): string =>
  s.endsWith(ANSI_RESET) ? s.slice(0, -ANSI_RESET.length) : s;

describe("fitModeLabel", () => {
  it("returns the label unchanged when it already fits", () => {
    assert.equal(fitModeLabel(" NORMAL ", 20), " NORMAL ");
    assert.equal(fitModeLabel(" INSERT ", 8), " INSERT ");
  });

  it("keeps the mode keyword, an ellipsis, and the trailing tail", () => {
    const result = fitModeLabel(" EX helloworld_ ", 10);
    assert.equal(result, " EX …rld_ ");
    assert.equal(visibleWidth(result), 10);
  });

  it("emits just the keyword and ellipsis when no suffix fits", () => {
    assert.equal(fitModeLabel(" EX command_ ", 5), " EX …");
  });

  it("plain-truncates the head when there is no mode keyword", () => {
    const raw = "XX some long text";
    const result = fitModeLabel(raw, 5);
    assert.ok(!result.includes("…"));
    assert.equal(visibleText(result), "XX so");
    assert.ok(visibleWidth(result) <= 5);
  });

  it("plain-truncates when the width cannot fit the keyword", () => {
    const raw = " NORMAL xyz_ ";
    const result = fitModeLabel(raw, 4);
    assert.ok(!result.includes("…"));
    assert.equal(visibleText(result), " NOR");
    assert.ok(visibleWidth(result) <= 4);
  });
});

// Intentional non-Vim surface: fitting host borders, not a statusline.
describe("layoutBorderModeLabel", () => {
  it("shrinks a label longer than a short host row", () => {
    const layout = layoutBorderModeLabel("───", 24, " INSERT ");
    assert.equal(visibleText(layout.label), " IN");
    assert.equal(visibleWidth(layout.before + layout.label + layout.after), 3);
  });

  it("bounds old-host scroll ellipses below three columns", () => {
    for (const width of [1, 2]) {
      const layout = layoutBorderModeLabel(
        "\x1b[34m...\x1b[39m",
        width,
        " INSERT ",
      );
      assert.equal(layout.label, "");
      assert.equal(visibleWidth(layout.before + layout.after), width);
    }
  });

  it("preserves an empty or fully annotated row without adding a label", () => {
    for (const source of ["", " ↑ 123 more "]) {
      assert.deepEqual(layoutBorderModeLabel(source, 80, " NORMAL "), {
        label: "",
        before: source,
        after: "",
      });
    }
  });

  it("anchors to the right edge or falls back to the larger left gap", () => {
    for (const [source, expected] of [
      ["────────── ↑ 8 more ──────────", "────────── ↑ 8 more ── INSERT "],
      ["────────── ↑ 8 more ───", " INSERT ── ↑ 8 more ───"],
      ["──── ↑ 8 more ────", "──── ↑ 8 more  INS"],
    ] as const) {
      const { before, label, after } = layoutBorderModeLabel(
        source,
        visibleWidth(source),
        " INSERT ",
        true,
      );
      assert.equal(
        (before + label + after).replaceAll(ANSI_RESET, ""),
        expected,
      );
    }
  });
});

describe("takeModeLabelSuffix", () => {
  it("returns empty for non-positive width", () => {
    assert.equal(takeModeLabelSuffix("hello", 0), "");
    assert.equal(takeModeLabelSuffix("hello", -3), "");
  });

  it("takes as many trailing graphemes as fit", () => {
    assert.equal(takeModeLabelSuffix("hello", 3), "llo");
    assert.equal(takeModeLabelSuffix("hello", 100), "hello");
  });

  it("never splits a wide grapheme", () => {
    assert.equal(takeModeLabelSuffix("a👍", 1), "");
    assert.equal(takeModeLabelSuffix("a👍", 2), "👍");
    assert.equal(takeModeLabelSuffix("a👍", 3), "a👍");
  });
});

import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * No file contains a double-encoded character.
 *
 * This exists because I did it. Renaming a prop in components/Tracker.tsx
 * with a PowerShell round-trip — `Get-Content -Raw` to read, UTF-8 to write
 * — read the file as the system codepage and wrote it back as UTF-8, which
 * turned every em dash into "â€”". Fifteen of them, in a file that had been
 * correct for weeks.
 *
 * Nothing caught it. It compiles, it lints, it passes every other test, and
 * the audit only reads prerendered text. It surfaced in a screenshot of the
 * tracker, where the sticky header read "Chapter 1: Just Like Paradise â€"
 * 0 of 22" — four months of careful em dashes undone by one shell command.
 *
 * The sequences below are what UTF-8 punctuation looks like after being
 * decoded as Windows-1252 and re-encoded. None of them is plausible in
 * real text, so finding one always means a file was mangled rather than
 * authored.
 */

const MANGLED: [string, string][] = [
  ["â€”", "em dash"],
  ["â€“", "en dash"],
  ["â€™", "right single quote"],
  ["â€œ", "left double quote"],
  ["â€\u009D", "right double quote"],
  ["â€¦", "ellipsis"],
  ["â†’", "right arrow"],
  ["Â·", "middle dot"],
  ["Â ", "non-breaking space"],
  ["Ã©", "e-acute"],
];

const SKIP = new Set(["node_modules", ".next", ".git", "out", "coverage"]);
const EXTENSIONS = /\.(ts|tsx|json|css|md|mjs|cjs)$/;

function sourceFiles(dir: string, found: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(full, found);
    else if (EXTENSIONS.test(entry.name)) found.push(full);
  }
  return found;
}

describe("text encoding", () => {
  const files = sourceFiles(process.cwd());

  it("finds files to check", () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it("has no double-encoded punctuation anywhere", () => {
    const damaged: string[] = [];

    for (const file of files) {
      // This test file necessarily contains the sequences it looks for.
      if (file.endsWith(`tests${path.sep}encoding.test.ts`)) continue;

      const text = fs.readFileSync(file, "utf8");
      for (const [sequence, name] of MANGLED) {
        const count = text.split(sequence).length - 1;
        if (count > 0) {
          damaged.push(
            `${path.relative(process.cwd(), file)}: ${count} mangled ${name}`,
          );
        }
      }
    }

    expect(damaged, damaged.join("\n")).toEqual([]);
  });

  /*
   * A BOM is the other half of the same mistake: PowerShell's `-Encoding
   * utf8` writes one, and Turbopack refuses to parse a JSON file that
   * starts with it. That cost a build once already.
   */
  it("has no byte-order mark on a JSON file", () => {
    const withBom = files
      .filter((file) => file.endsWith(".json"))
      .filter((file) => {
        const head = fs.readFileSync(file).subarray(0, 3);
        return head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf;
      })
      .map((file) => path.relative(process.cwd(), file));

    expect(withBom, withBom.join("\n")).toEqual([]);
  });
});

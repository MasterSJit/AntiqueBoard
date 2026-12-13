import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const v = readFileSync("VERSION", "utf8").trim();

test("VERSION matches newest CHANGELOG entry", () => {
  const first = readFileSync("CHANGELOG.md", "utf8").match(/^## \[(\d+\.\d+\.\d+)\]/m)?.[1];
  expect(first).toBe(v);
});

test("package.json, tauri.conf.json and Cargo.toml carry the same version", () => {
  expect(JSON.parse(readFileSync("package.json", "utf8")).version).toBe(v);
  expect(JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8")).version).toBe(v);
  expect(readFileSync("src-tauri/Cargo.toml", "utf8").match(/^version = "(.+)"/m)?.[1]).toBe(v);
});

test("a change document exists for this version", () => {
  expect(() => readFileSync(`docs/changes/${v}.md`, "utf8")).not.toThrow();
});

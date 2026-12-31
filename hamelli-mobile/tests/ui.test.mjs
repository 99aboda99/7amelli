import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const uiRoot = path.resolve(import.meta.dirname, "..");

test("UI matches Hameli desktop palette tokens (no neon borders)", () => {
  const themeSrc = fs.readFileSync(path.join(uiRoot, "src/theme.ts"), "utf8");
  assert.match(themeSrc, /#0B0F17/);
  assert.match(themeSrc, /#111827/);
  assert.match(themeSrc, /#1F2937/);
  assert.match(themeSrc, /#10B981/);
});

test("Native module exports all required UniFFI Rust functions", () => {
  const modSrc = fs.readFileSync(path.join(uiRoot, "modules/rust-dl-native/index.ts"), "utf8");
  for (const fn of [
    "initEngine",
    "extractMediaInfo",
    "startDownload",
    "cancelDownload",
    "probeMediaFile",
    "checkAndUpdateExtractors",
    "getExtractorsVersion",
    "detectPlatformFromUrl",
  ]) {
    assert.ok(modSrc.includes(`export async function ${fn}`) || modSrc.includes(`export function ${fn}`), `Missing export ${fn}`);
  }
});

test("Expo Router tabs include Home, Downloads, and Settings screens", () => {
  for (const file of ["src/app/(tabs)/index.tsx", "src/app/(tabs)/downloads.tsx", "src/app/(tabs)/settings.tsx"]) {
    assert.ok(fs.existsSync(path.join(uiRoot, file)), `Missing screen ${file}`);
  }
});

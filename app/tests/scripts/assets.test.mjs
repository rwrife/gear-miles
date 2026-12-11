import { strict as assert } from "node:assert";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("asset scripts work in paths with spaces and URL-special characters", () => {
  const root = mkdtempSync(join(tmpdir(), "gear miles #"));
  const scripts = join(root, "app", "scripts");
  const dist = join(root, "app", "dist");
  try {
    mkdirSync(scripts, { recursive: true });
    mkdirSync(dist, { recursive: true });
    for (const name of ["audit_assets.mjs", "embed_bundle.mjs"]) {
      copyFileSync(fileURLToPath(new URL(`../../scripts/${name}`, import.meta.url)), join(scripts, name));
    }
    const index = join(dist, "index.html");
    writeFileSync(index, "<html>Gear Miles</html>");
    const run = (name, ...args) => spawnSync(process.execPath, [join(scripts, name), ...args], { encoding: "utf8" });
    for (const result of [run("audit_assets.mjs"), run("embed_bundle.mjs")]) {
      assert.equal(result.status, 0, result.stderr);
    }
    const output = join(root, "firmware", "main");
    for (const name of ["web_assets.h", "web_assets.c", "web_assets_manifest.json"]) {
      const path = join(output, name);
      writeFileSync(path, readFileSync(path, "utf8").replace(/\n/g, "\r\n"));
    }
    const check = run("embed_bundle.mjs", "--check");
    assert.equal(check.status, 0, check.stderr);
    writeFileSync(index, '<script src="https://example.com/app.js"></script>');
    assert.equal(run("audit_assets.mjs").status, 1);
    assert.equal(run("embed_bundle.mjs", "--check").status, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { repositoryName, resolveImports, loadRepository, ImportError } from "../src/lib/repository";

test("normalizes pasted GitHub links and rejects other hosts and subpaths", () => {
  for (const url of ["https://github.com/x/y.git", " github.com/x/y/ ", "https://github.com/x/y?tab=readme#start"]) {
    assert.equal(repositoryName(url), "x/y");
  }
  for (const url of ["https://github.com.evil.com/x/y", "github.com/x/..", "github.com/x/y/tree/main", "file:///x/y"]) {
    assert.throws(() => repositoryName(url), ImportError);
  }
});

test("resolves relative imports, re-exports, aliases and CommonJS to real files", () => {
  const paths = ["src/lib/index.ts", "src/a.tsx", "src/b.ts", "src/c.js"];
  const file = { path: "src/app/page.tsx", imports: [], source: `
    import lib from "../lib";
    export * from "@/a";
    import "../b.js";
    require("../c");
    require("../c");
    // import "../ignored";
    import "react";
  ` };
  assert.deepEqual(resolveImports(file, new Set([...paths, "src/ignored.ts"])), paths);
});

test("handles a missing or private GitHub repository", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 404 }));
  await assert.rejects(loadRepository("github.com/x/y"), /public/);
});

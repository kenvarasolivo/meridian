import test from "node:test";
import assert from "node:assert/strict";
import { repositoryName, resolveImports, loadRepository, ImportError } from "../src/lib/repository";
import { architecture, repositoryAtlas, repositoryGraph } from "../src/lib/repository-graph";
import { layoutAtlas } from "../src/lib/atlas-layout";

test("repository graphs preserve import direction and separate real folder hubs", () => {
  const files = [
    { path: "src/ui/page.ts", source: "", imports: ["src/lib/a.ts", "src/lib/b.ts"] },
    { path: "src/lib/a.ts", source: "", imports: ["src/lib/b.ts"] },
    { path: "src/lib/b.ts", source: "", imports: [] },
  ];
  const graph = repositoryGraph(files);
  const model = repositoryAtlas(graph, null);
  const hubs = layoutAtlas(model).filter(node => node.kind === "module");
  assert.equal(hubs.length, 2);
  assert.notEqual(hubs[0].x, hubs[1].x);
  assert.equal(model.links.filter(link => link.kind === "import").length, 3);
  assert.deepEqual(architecture(graph, null, files[0]).edges, [
    { source: "src/ui/", target: "src/lib/", count: 2 },
  ]);
  assert.deepEqual(architecture(graph, "src/lib/", files[1]).edges, [
    { source: "file:src/lib/a.ts", target: "file:src/lib/b.ts", count: 1 },
  ]);
});

test("large flat projects retain the selected file without inventing imports", () => {
  const files = Array.from({length: 500}, (_, i) => ({ path: i + ".md", source: "", imports: [] }));
  const graph = repositoryGraph(files);
  const atlas = repositoryAtlas(graph, files[499]);
  assert.ok(atlas.nodes.some(node => node.name === "499.md"));
  const map = architecture(graph, null, files[499]);
  assert.ok(map.ids.includes("file:499.md"));
  assert.equal(map.edges.length, 0);
});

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

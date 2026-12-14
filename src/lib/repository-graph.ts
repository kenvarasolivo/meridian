import type { RepoFile } from "./repository";
import type { AtlasModel, AtlasPoint } from "./atlas";

const palette = [
  "#92bcff",
  "#75d9ad",
  "#c4a4f4",
  "#e5bd72",
  "#ed9c86",
  "#71cbd7",
  "#ec96c4",
];
export const fileId = (path: string) => "file:" + path;

export function folderOf(path: string) {
  const parts = path.split("/");
  if (parts.length === 1) return "/";
  return (
    parts.slice(0, parts[0] === "src" && parts.length > 2 ? 2 : 1).join("/") +
    "/"
  );
}

export function repositoryGraph(files: RepoFile[]) {
  const groups = new Map<string, RepoFile[]>();
  const byPath = new Map(files.map((file) => [file.path, file]));
  const incoming = new Map(files.map((file) => [file.path, [] as RepoFile[]]));
  const degrees = new Map(
    files.map((file) => [file.path, file.imports.length]),
  );
  for (const file of files) {
    const folder = folderOf(file.path);
    if (!groups.has(folder)) groups.set(folder, []);
    groups.get(folder)!.push(file);
    for (const path of file.imports) {
      incoming.get(path)?.push(file);
      degrees.set(path, (degrees.get(path) ?? 0) + 1);
    }
  }
  const ranked = [...files].sort(
    (a, b) => degrees.get(b.path)! - degrees.get(a.path)!,
  );
  const colors = new Map(
    [...groups.keys()].map((key, index) => [
      key,
      palette[index % palette.length],
    ]),
  );

  const production = ranked.filter(
    (file) =>
      file.imports.length &&
      !/(^|\/)(tests?(-d)?|examples?|__tests__|fixtures?|specs?)\/|\.(spec|test)\./i.test(
        file.path,
      ),
  );
  const entry = (file: RepoFile) =>
    /(^|\/)(main|index|app|page|server)\.[cm]?[jt]sx?$/i.test(file.path);
  const productionSet = new Set(production);
  const roots = production.filter(
    (file) =>
      !incoming.get(file.path)!.some((importer) => productionSet.has(importer)),
  );
  const start =
    roots.find(entry) ??
    production.find(entry) ??
    roots[0] ??
    production[0] ??
    ranked.find((file) => file.imports.length) ??
    ranked[0];
  return { groups, byPath, ranked, colors, degrees, incoming, start };
}

export type RepositoryGraph = ReturnType<typeof repositoryGraph>;

export function repositoryAtlas(
  graph: RepositoryGraph,
  selected: RepoFile | null,
): AtlasModel {
  // Bound canvas work on large repositories. A searched file always gets a point.
  const visible = new Set(graph.ranked.slice(0, 450));
  if (selected) visible.add(selected);
  const folders = new Set([...visible].map((file) => folderOf(file.path)));
  const nodes: AtlasPoint[] = [];
  const links: AtlasModel["links"] = [];
  for (const folder of folders) {
    nodes.push({
      id: folder,
      name: folder === "/" ? "Root" : folder,
      kind: "module",
      moduleId: folder,
      color: graph.colors.get(folder)!,
      connections: graph.groups.get(folder)!.length,
      x: 0,
      y: 0,
      z: 0,
    });
  }
  for (const file of visible) {
    const folder = folderOf(file.path);
    const id = fileId(file.path);
    nodes.push({
      id,
      name: file.path,
      kind: "file",
      moduleId: folder,
      color: graph.colors.get(folder)!,
      connections: graph.degrees.get(file.path)!,
      x: 0,
      y: 0,
      z: 0,
    });
    links.push({
      id: "parent:" + id,
      source: folder,
      target: id,
      kind: "source",
      label: "Contains",
    });
    for (const path of file.imports) {
      if (visible.has(graph.byPath.get(path)!)) {
        links.push({
          id: "import:" + links.length,
          source: id,
          target: fileId(path),
          kind: "import",
          label: "Imports",
        });
      }
    }
  }
  return { nodes, links };
}

export function architecture(
  graph: RepositoryGraph,
  folder: string | null,
  selected: RepoFile,
) {
  const members = folder ? graph.groups.get(folder)! : null;
  const pool = members ?? graph.ranked;
  const overview = !members && graph.groups.size > 1;
  const ids = new Set<string>();
  const edges = new Map<
    string,
    { source: string; target: string; count: number }
  >();
  const idFor = (file: RepoFile) =>
    overview ? folderOf(file.path) : fileId(file.path);
  for (const file of graph.ranked) {
    if (ids.size >= 36) break;
    if (!folder || folderOf(file.path) === folder) ids.add(idFor(file));
  }
  if (
    (!folder || folderOf(selected.path) === folder) &&
    !ids.has(idFor(selected))
  )
    ids.add(idFor(selected));
  for (const file of pool) {
    const source = idFor(file);
    if (!ids.has(source)) continue;
    for (const path of file.imports) {
      const target = overview ? folderOf(path) : fileId(path);
      if (source === target || !ids.has(target)) continue;
      const key = JSON.stringify([source, target]);
      const edge = edges.get(key) ?? { source, target, count: 0 };
      edge.count++;
      edges.set(key, edge);
    }
  }
  return {
    ids: [...ids],
    edges: [...edges.values()],
    total: overview ? graph.groups.size : pool.length,
    overview,
  };
}

export function neighborhood(
  graph: RepositoryGraph,
  file: RepoFile,
  limit = 5,
) {
  const center = fileId(file.path);
  const incoming = graph.incoming
    .get(file.path)!
    .map((f) => f.path)
    .filter((path) => path !== file.path);
  const outgoing = file.imports.filter((path) => path !== file.path);
  const left = incoming.slice(0, limit);
  const right = outgoing.filter((path) => !left.includes(path)).slice(0, limit);
  const ids = [...left, file.path, ...right].map(fileId);
  const edges = [
    ...incoming
      .filter((path) => ids.includes(fileId(path)))
      .map((path) => ({ source: fileId(path), target: center, count: 1 })),
    ...outgoing
      .filter((path) => ids.includes(fileId(path)))
      .map((path) => ({ source: center, target: fileId(path), count: 1 })),
  ];
  return {
    ids,
    edges,
    total: new Set([...incoming, file.path, ...outgoing]).size,
    overview: false,
    left: left.length,
  };
}

export function importPath(graph: RepositoryGraph, start: RepoFile) {
  const steps = [start];
  const seen = new Set([start.path]);
  while (steps.length < 8) {
    const next = steps[steps.length - 1].imports
      .filter((path) => !seen.has(path))
      .map((path) => graph.byPath.get(path)!)
      .sort((a, b) => b.imports.length - a.imports.length)[0];
    if (!next) break;
    seen.add(next.path);
    steps.push(next);
  }
  return steps;
}

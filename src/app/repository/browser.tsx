"use client";

import { useMemo, useState } from "react";
import { fileId, folderOf, repositoryGraph } from "@/lib/repository-graph";
import { ArchitectureMap, RepositoryAtlas } from "./graphs";
import { ArrowRight, ArrowUpRight, FileCode2 } from "lucide-react";
import type { RepoFile } from "@/lib/repository";

export function RepositoryBrowser({
  name,
  files,
}: {
  name: string;
  files: RepoFile[];
}) {
  const [selected, select] = useState(() =>
    files.reduce(
      (best, file) => (file.imports.length > best.imports.length ? file : best),
      files.find((file) => /^readme\.md$/i.test(file.path)) ?? files[0],
    ),
  );
  const [query, search] = useState("");
  const graph = useMemo(() => repositoryGraph(files), [files]);
  const [view, setView] = useState("3D Atlas");
  const [focus, setFocus] = useState<string | null>(null);
  const [folder, setFolder] = useState<string | null>(null);
  function choose(id: string | null) {
    setFocus(id);
    if (!id || graph.groups.has(id)) {
      setFolder(id);
      search("");
      if (id) select(graph.groups.get(id)![0]);
    } else {
      const file = graph.byPath.get(id.slice(5))!;
      select(file);
      if (folder && folderOf(file.path) !== folder) setFolder(null);
    }
  }
  const props = { graph, selected, focus, folder, choose };
  const matches = (folder ? graph.groups.get(folder)! : files).filter((file) =>
    file.path.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const incoming = files.filter((file) => file.imports.includes(selected.path));
  const outgoing = files.filter((file) => selected.imports.includes(file.path));
  const count = files.reduce((sum, file) => sum + file.imports.length, 0);

  function fileButton(file: RepoFile) {
    return (
      <button
        key={file.path}
        aria-pressed={file === selected}
        onClick={() => choose(fileId(file.path))}
      >
        <FileCode2 size={15} />
        {file.path}
      </button>
    );
  }

  function neighbors(label: string, items: RepoFile[]) {
    return (
      <div>
        <h3>
          {label} · {items.length}
        </h3>
        {items.length ? items.map(fileButton) : <p>None detected</p>}
      </div>
    );
  }

  return (
    <>
      <div className="repo-title">
        <h1>{name}</h1>
        <span>
          {files.length} files · {count} local imports
        </span>
      </div>
      <p>
        Links show detected JS and TS imports. Large and binary files may have
        no preview.
      </p>
      <div className="repo-workspace">
        <aside>
          {folder && (
            <button onClick={() => choose(null)}>← All files · {folder}</button>
          )}
          <input
            type="search"
            aria-label="Find a file"
            placeholder="Find a file…"
            value={query}
            onChange={(event) => search(event.target.value)}
          />
          <div>
            {matches.length ? (
              matches.map(fileButton)
            ) : (
              <p>No matching files</p>
            )}
          </div>
        </aside>
        <section>
          <nav className="repo-tabs" aria-label="Repository views">
            {["3D Atlas", "Architecture", "Source"].map((tab) => (
              <button
                key={tab}
                aria-pressed={view === tab}
                onClick={() => setView(tab)}
              >
                {tab}
              </button>
            ))}
          </nav>
          {view !== "Source" && (
            <>
              <div className="repo-selection">
                <button onClick={() => choose(null)}>
                  {folder ? "← All folders" : "Overview"}
                </button>
                <strong>
                  {folder ??
                    (focus ? selected.path : graph.groups.size + " folders")}
                </strong>
              </div>
              {view === "3D Atlas" ? (
                <RepositoryAtlas {...props} />
              ) : (
                <ArchitectureMap {...props} />
              )}
              <div className="repo-selection">
                <strong>{selected.path}</strong>
                <button onClick={() => setView("Source")}>Open source →</button>
              </div>
            </>
          )}
          <div className="repo-map" aria-label="File dependencies">
            {neighbors("Imported by", incoming)}
            <ArrowRight />
            <strong>{selected.path}</strong>
            <ArrowRight />
            {neighbors("Imports", outgoing)}
          </div>
          {view === "Source" && (
            <>
              <div className="repo-source">
                <h2>{selected.path}</h2>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    "https://github.com/" +
                    name +
                    "/blob/HEAD/" +
                    selected.path.split("/").map(encodeURIComponent).join("/")
                  }
                >
                  GitHub <ArrowUpRight size={15} />
                </a>
              </div>
              <pre key={selected.path} tabIndex={0}>
                {selected.source === null
                  ? "Preview unavailable. Open this file on GitHub."
                  : selected.source || "Empty file"}
              </pre>
            </>
          )}
        </section>
      </div>
    </>
  );
}

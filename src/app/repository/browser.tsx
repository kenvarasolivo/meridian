"use client";

import { useState } from "react";
import { ArrowRight, ArrowUpRight, FileCode2 } from "lucide-react";
import type { RepoFile } from "@/lib/repository";

export function RepositoryBrowser({ name, files }: { name: string; files: RepoFile[] }) {
  const [selected, select] = useState(() => files.reduce((best, file) =>
    file.imports.length > best.imports.length ? file : best,
    files.find(file => /^readme\.md$/i.test(file.path)) ?? files[0]));
  const [query, search] = useState("");
  const matches = files.filter(file => file.path.toLowerCase().includes(query.trim().toLowerCase()));
  const incoming = files.filter(file => file.imports.includes(selected.path));
  const outgoing = files.filter(file => selected.imports.includes(file.path));
  const count = files.reduce((sum, file) => sum + file.imports.length, 0);

  function fileButton(file: RepoFile) {
    return <button key={file.path} aria-pressed={file === selected} onClick={() => select(file)}>
      <FileCode2 size={15} />{file.path}
    </button>;
  }

  function neighbors(label: string, items: RepoFile[]) {
    return <div>
      <h3>{label} · {items.length}</h3>
      {items.length ? items.map(fileButton) : <p>None detected</p>}
    </div>;
  }

  return <>
    <div className="repo-title">
      <h1>{name}</h1>
      <span>{files.length} files · {count} local imports</span>
    </div>
    <p>Links show detected JS and TS imports. Large and binary files may have no preview.</p>
    <div className="repo-workspace">
      <aside>
        <input type="search" aria-label="Find a file" placeholder="Find a file…" value={query}
          onChange={event => search(event.target.value)} />
        <div>{matches.length ? matches.map(fileButton) : <p>No matching files</p>}</div>
      </aside>
      <section>
        <div className="repo-map" aria-label="File dependencies">
          {neighbors("Imported by", incoming)}
          <ArrowRight />
          <strong>{selected.path}</strong>
          <ArrowRight />
          {neighbors("Imports", outgoing)}
        </div>
        <div className="repo-source">
          <h2>{selected.path}</h2>
          <a target="_blank" rel="noreferrer" href={"https://github.com/" + name + "/blob/HEAD/" + selected.path.split("/").map(encodeURIComponent).join("/")}>
            GitHub <ArrowUpRight size={15} />
          </a>
        </div>
        <pre key={selected.path} tabIndex={0}>{selected.source === null
          ? "Preview unavailable. Open this file on GitHub."
          : selected.source || "Empty file"}</pre>
      </section>
    </div>
  </>;
}

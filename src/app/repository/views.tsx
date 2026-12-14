"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileCode2,
  Folder,
  Network,
  Orbit,
  Route,
} from "lucide-react";
import { fileId, folderOf, importPath } from "@/lib/repository-graph";
import { CodePreview } from "@/components/code-preview";
import { useRepository } from "./browser";
import { ArchitectureMap, RepositoryAtlas } from "./graphs";

function FileRow({
  path,
  note,
  source = false,
}: {
  path: string;
  note?: string;
  source?: boolean;
}) {
  const { graph, href } = useRepository();
  return (
    <Link
      className="repo-row"
      prefetch={false}
      href={href(source ? "source" : "explore", path)}
      title={path}
    >
      <FileCode2
        size={16}
        style={{ color: graph.colors.get(folderOf(path)) }}
      />
      <span>
        {path}
        {note && <small>{note}</small>}
      </span>
      <ArrowRight size={14} />
    </Link>
  );
}

function Details({ source = false }: { source?: boolean }) {
  const { selected, graph, href } = useRepository();
  const incoming = graph.incoming.get(selected.path)!;
  return (
    <aside key={selected.path} className="repo-panel">
      <h2>{selected.path.split("/").pop()}</h2>
      <p>{selected.path}</p>
      <div className="repo-actions">
        {!source && (
          <Link className="repo-primary" href={href("source", selected.path)}>
            <FileCode2 size={15} />
            Open source
          </Link>
        )}
        {!!selected.imports.length && (
          <Link href={href("flows", selected.path)}>
            <Route size={15} />
            Trace path
          </Link>
        )}
      </div>

      {[
        {
          title: "Imports",
          paths: selected.imports,
          empty: "No local imports found.",
        },
        {
          title: "Imported by",
          paths: incoming.map((file) => file.path),
          empty: "No local importers found.",
        },
      ].map(({ title, paths, empty }) => (
        <details key={title} open={paths.length <= 8}>
          <summary>
            {title} ({paths.length})
          </summary>
          {paths.map((path) => (
            <FileRow key={path} path={path} source={source} />
          ))}
          {!paths.length && <p>{empty}</p>}
        </details>
      ))}
      <p>Links cover detected local JS and TS imports.</p>
    </aside>
  );
}

function MapView({
  mode,
}: {
  mode: "atlas" | "detail" | "folders" | "preview";
}) {
  const { graph, selected, href } = useRepository();
  const router = useRouter();
  const params = useSearchParams();
  const group = params.get("folder") ?? "";
  const folder = mode === "folders" && graph.groups.has(group) ? group : null;
  const atlas = mode === "atlas" || mode === "preview";
  const props = {
    graph,
    selected: folder ? graph.groups.get(folder)![0] : selected,
    folder,
    focus:
      mode === "folders" || mode === "preview" ? null : fileId(selected.path),
    choose: (id: string | null) => {
      if (!id) {
        return;
      }
      if (graph.groups.has(id)) router.push(href("diagrams", undefined, id));
      else if (mode === "detail" && id === fileId(selected.path))
        router.push(href("source", selected.path));
      else
        router.push(
          href("explore", id.slice(5)) +
            (mode === "atlas" ? "&view=atlas" : ""),
        );
    },
  };
  return (
    <div className="repo-map">
      {atlas ? (
        <RepositoryAtlas {...props} />
      ) : (
        <ArchitectureMap
          key={folder ?? selected.path}
          {...props}
          detail={mode === "detail"}
        />
      )}
    </div>
  );
}

export function Overview() {
  const { graph, href, name } = useRepository();
  const { ranked, start } = graph;
  const readme = ranked.find((f) =>
    /^readme(\.md|\.rst|\.txt)?$/i.test(f.path),
  );
  const connected = ranked.filter(
    (f) => graph.degrees.get(f.path)! > 0 && f !== start,
  );
  const count = ranked.reduce((n, f) => n + f.imports.length, 0);
  return (
    <main className="repo-split">
      <div className="repo-content">
        <div className="repo-intro">
          <h2>{name.split("/")[1]}</h2>
          <p>
            {ranked.length} files &middot; {graph.groups.size} folder groups
            &middot; {count} local imports
          </p>
        </div>
        <MapView mode="preview" />
      </div>
      <aside className="repo-panel">
        <h2>Start here</h2>
        <p>
          {count
            ? "Choose a file to see what it uses and which files depend on it."
            : "Explore the folders and source. No local JavaScript or TypeScript imports were detected."}
        </p>
        {readme && (
          <Link className="repo-row" href={href("source", readme.path)}>
            <BookOpen size={16} />
            {readme.path}
            <ArrowRight size={14} />
          </Link>
        )}
        {count > 0 && (
          <>
            <h3>Suggested starting file</h3>
            <FileRow
              path={start.path}
              note={
                start.imports.length +
                " imports, " +
                graph.incoming.get(start.path)!.length +
                " importers"
              }
            />
            <div className="repo-actions">
              <Link className="repo-primary" href={href("explore", start.path)}>
                <Network size={16} />
                Explore dependencies
              </Link>
            </div>
          </>
        )}
        {connected.length > 0 ? (
          <>
            <h3>Most connected</h3>
            {connected.slice(0, 5).map((f) => (
              <FileRow
                key={f.path}
                path={f.path}
                note={graph.degrees.get(f.path) + " connections"}
              />
            ))}
          </>
        ) : (
          !count &&
          ranked
            .filter((f) => f !== readme)
            .slice(0, 6)
            .map((f) => <FileRow key={f.path} path={f.path} source />)
        )}
      </aside>
    </main>
  );
}

export function Explore() {
  const { selected, href } = useRepository();
  const atlas = useSearchParams().get("view") === "atlas";
  const router = useRouter();
  return (
    <main className="repo-split">
      <div className="repo-content">
        <div className="map-toolbar">
          <div className="view-tabs">
            <button
              className={!atlas ? "active" : ""}
              aria-pressed={!atlas}
              onClick={() => router.push(href("explore", selected.path))}
            >
              <Network size={15} />
              Dependencies
            </button>
            <button
              className={atlas ? "active" : ""}
              aria-pressed={atlas}
              onClick={() =>
                router.push(href("explore", selected.path) + "&view=atlas")
              }
            >
              <Orbit size={15} />
              Atlas
            </button>
          </div>
        </div>
        <MapView mode={atlas ? "atlas" : "detail"} />
      </div>
      <Details />
    </main>
  );
}

export function Diagrams() {
  const { graph, href } = useRepository();
  const group = useSearchParams().get("folder") ?? "";
  const members = graph.groups.get(group);
  return (
    <main className="repo-split">
      <div className="repo-content">
        <div className="repo-intro">
          <h2>{members ? (group === "/" ? "Root" : group) : "Folder map"}</h2>
          {members && <Link href={href("diagrams")}>All folders</Link>}
        </div>
        <MapView mode="folders" />
      </div>
      <aside key={group} className="repo-panel">
        <h2>{members ? "Files" : "Folders"}</h2>
        <p>
          {members
            ? "Choose a file to see its connections across folders."
            : "Open a folder to see the files inside. Arrows show local imports between groups."}
        </p>
        {members
          ? members.map((f) => <FileRow key={f.path} path={f.path} />)
          : [...graph.groups].map(([f, list]) => (
              <Link
                className="repo-row"
                key={f}
                prefetch={false}
                href={href("diagrams", undefined, f)}
              >
                <Folder size={16} style={{ color: graph.colors.get(f) }} />
                {f === "/" ? "Root" : f}
                <small>{list.length}</small>
              </Link>
            ))}
      </aside>
    </main>
  );
}

export function Flows() {
  const { graph, selected, href } = useRepository();
  const steps = importPath(graph, selected);
  return (
    <main className="repo-split">
      <div className="repo-reader">
        <h2>Follow an import path</h2>
        <p>
          Each file imports the next. This example follows the dependency with
          the most local imports, stopping after eight files or before a repeat.
          Runtime order can differ.
        </p>
        <ol>
          {steps.map((f, i) => (
            <li key={f.path}>
              <span>{i + 1}</span>
              <div>
                <h3>{f.path}</h3>
                <div className="repo-actions">
                  <Link href={href("source", f.path)}>Read source</Link>
                  <Link href={href("explore", f.path)}>See connections</Link>
                </div>
              </div>
            </li>
          ))}
        </ol>
        {steps.length === 1 && (
          <p>No further local imports detected for this file.</p>
        )}
      </div>
      <aside className="repo-panel">
        <h2>Start from another file</h2>
        {graph.ranked
          .filter((f) => f.imports.length && f !== selected)
          .slice(0, 24)
          .map((f) => (
            <Link
              className="repo-row"
              key={f.path}
              href={href("flows", f.path)}
            >
              <Route size={15} />
              {f.path}
            </Link>
          ))}
        <p>
          Use file search to explore any file, then choose Trace path if it has
          imports.
        </p>
      </aside>
    </main>
  );
}

export function Source() {
  const { selected, href, name } = useRepository();
  return (
    <main className="repo-split">
      <div className="repo-content">
        <div className="repo-intro">
          <h2>{selected.path}</h2>
          <div className="repo-actions">
            <Link href={href("explore", selected.path)}>
              <Network size={16} />
              Dependencies
            </Link>
            <a
              href={
                "https://github.com/" +
                name +
                "/blob/HEAD/" +
                selected.path.split("/").map(encodeURIComponent).join("/")
              }
              target="_blank"
              rel="noreferrer"
            >
              GitHub <ArrowUpRight size={15} />
            </a>
          </div>
        </div>
        {selected.source ? (
          <CodePreview
            key={selected.path}
            file={{ path: selected.path, code: selected.source }}
          />
        ) : (
          <p className="repo-intro">
            {selected.source === null
              ? "Preview unavailable. Open this file on GitHub."
              : "Empty file"}
          </p>
        )}
      </div>
      <Details source />
    </main>
  );
}

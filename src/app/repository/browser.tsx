"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { useSearchParams, useSelectedLayoutSegment } from "next/navigation";
import {
  Blocks,
  ChevronDown,
  ChevronRight,
  FileCode2,
  Folder,
  Github,
  Menu,
  Network,
  Route,
  Search,
  Workflow,
} from "lucide-react";
import { SidebarFrame } from "@/components/sidebar";
import { Modal } from "@/components/modal";
import {
  repositoryGraph,
  folderOf,
  type RepositoryGraph,
} from "@/lib/repository-graph";
import type { RepoFile } from "@/lib/repository";

const pages = [
  ["", "Overview", Blocks],
  ["explore", "Explore", Network],
  ["flows", "Import paths", Route],
  ["diagrams", "Diagrams", Workflow],
  ["source", "Source", FileCode2],
] as const;
type Page = (typeof pages)[number][0];
type Workspace = {
  graph: RepositoryGraph;
  name: string;
  selected: RepoFile;
  href: (page: Page, path?: string, folder?: string) => string;
};
const Context = createContext<Workspace | null>(null);
export function useRepository() {
  return useContext(Context)!;
}

export function RepositoryBrowser({
  name,
  files,
  children,
}: {
  name: string;
  files: RepoFile[];
  children: React.ReactNode;
}) {
  const graph = useMemo(() => repositoryGraph(files), [files]);
  const params = useSearchParams();
  const page = useSelectedLayoutSegment() ?? "";
  const [collapsed, collapse] = useState(false);
  const [mobile, open] = useState(false);
  const [modal, show] = useState<"search" | "help" | null>(null);
  const [query, search] = useState("");
  const [filter, setFilter] = useState("");
  const close = useCallback(() => {
    show(null);
    search("");
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open(false);
        show("search");
      }
      if (e.key === "Escape") open(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const selected = graph.byPath.get(params.get("file") ?? "") ?? graph.start;
  const folder = params.get("folder");
  function href(view: Page, path?: string, group?: string) {
    const q = new URLSearchParams();
    if (path) q.set("file", path);
    if (group) q.set("folder", group);
    return (
      "/repository/" + name + (view ? "/" + view : "") + (q.size ? "?" + q : "")
    );
  }
  const groups = [...graph.groups.keys()].filter((f) =>
    f.toLowerCase().includes(filter.toLowerCase()),
  );
  const results = graph.ranked.filter((f) =>
    f.path.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const destination = page === "source" ? "source" : "explore";
  return (
    <Context.Provider value={{ graph, name, selected, href }}>
      <div className={"app-shell" + (collapsed ? " sidebar-collapsed" : "")}>
        <SidebarFrame
          collapsed={collapsed}
          mobileOpen={mobile}
          onToggle={() => collapse(!collapsed)}
          onCloseMobile={() => open(false)}
          onHelp={() => {
            open(false);
            show("help");
          }}
          branch="Default branch"
        >
          <div className="project-switcher-wrap">
            <Link
              className="project-switcher"
              href="/repository"
              title="Switch repository"
            >
              <span className="project-avatar">
                <Github size={18} />
              </span>
              <span className="project-switcher-text">
                <strong>{name.split("/")[1]}</strong>
                <span>
                  <i className="status-dot" />
                  {name.split("/")[0]}
                </span>
              </span>
              <ChevronDown size={14} className="project-chevron" />
            </Link>
          </div>
          <nav className="primary-nav" aria-label="Main navigation">
            {pages.map(([slug, label, Icon]) => (
              <Link
                key={slug}
                href={href(
                  slug,
                  slug && slug !== "diagrams" ? selected.path : undefined,
                )}
                title={label}
                onClick={() => open(false)}
                className={"nav-item" + (page === slug ? " active" : "")}
                aria-current={page === slug ? "page" : undefined}
              >
                <Icon size={18} />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
          <div className="sidebar-components">
            <div className="sidebar-section-title">
              <span>Folders</span>
              <span>{graph.groups.size}</span>
            </div>
            <label className="component-filter">
              <Search size={14} />
              <input
                aria-label="Filter folders"
                placeholder="Filter folders"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </label>
            <div className="component-list">
              {groups.map((f) => (
                <Link
                  key={f}
                  prefetch={false}
                  title={f}
                  className={
                    "component-list-item" +
                    ((page === "diagrams"
                      ? folder
                      : page && folderOf(selected.path)) === f
                      ? " selected"
                      : "")
                  }
                  href={href("diagrams", undefined, f)}
                  onClick={() => open(false)}
                >
                  <Folder size={15} style={{ color: graph.colors.get(f) }} />
                  <span>{f === "/" ? "Root" : f}</span>
                  <small>{graph.groups.get(f)!.length}</small>
                </Link>
              ))}
              {!groups.length && (
                <p className="no-components">No matching folders</p>
              )}
            </div>
          </div>
        </SidebarFrame>
        <div className="app-workspace">
          <header className="topbar">
            <div className="topbar-location">
              <button
                className="icon-button mobile-menu"
                aria-label="Open navigation"
                onClick={() => open(true)}
              >
                <Menu size={18} />
              </button>
              <nav className="breadcrumbs">
                <Link href={href("")}>{name}</Link>
                <ChevronRight size={14} />
                <h1>{pages.find(([slug]) => slug === page)?.[1]}</h1>
              </nav>
            </div>
            <button
              className="search-trigger"
              aria-label="Find a file"
              onClick={() => show("search")}
            >
              <Search size={16} />
              <span>Find a file</span>
              <kbd>Ctrl K</kbd>
            </button>
          </header>
          {children}
        </div>
      </div>
      {modal === "search" && (
        <Modal title="Find a file" onClose={close} className="repo-dialog">
          <input
            type="search"
            aria-label="Search all files"
            placeholder="Search by file name or path"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter")
                e.currentTarget.parentElement?.querySelector("a")?.click();
            }}
          />
          <p>
            {results.length
              ? results.length + " files in " + name
              : "No files found. Try a shorter name."}
          </p>
          <div key={query}>
            {results.slice(0, 100).map((f) => (
              <Link
                key={f.path}
                prefetch={false}
                className="repo-row"
                href={href(destination, f.path)}
                onClick={close}
              >
                <FileCode2 size={16} />
                {f.path}
              </Link>
            ))}
            {results.length > 100 && (
              <p>Showing the first 100. Type more to narrow the results.</p>
            )}
          </div>
        </Modal>
      )}
      {modal === "help" && (
        <Modal title="Help" onClose={close} className="repo-dialog">
          <h2>Reading the map</h2>
          <p>
            Choose a folder to see its files, or press Ctrl K to find a file
            anywhere in the repository.
          </p>
          <p>
            Arrows point from a file to the file it imports. Follow them to
            understand what a file uses. Go backwards to see what might be
            affected by a change.
          </p>
          <p>
            Meridian detects local JavaScript and TypeScript imports. Missing
            links can also mean an unsupported language, alias or unavailable
            preview.
          </p>
        </Modal>
      )}
    </Context.Provider>
  );
}

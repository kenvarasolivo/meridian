import { posix } from "node:path";
import ts from "typescript";
import { fromBufferPromise } from "yauzl";

export type RepoFile = { path: string; source: string | null; imports: string[] };
export class ImportError extends Error {}

export function repositoryName(input: string) {
  const match = input.trim().match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([a-z0-9-]{1,39})\/([\w.-]{1,104})\/?(?:[?#].*)?$/i);
  const repo = match?.[2].replace(/\.git$/i, "");
  if (!match || !repo || /^\.+$/.test(repo)) {
    throw new ImportError("Paste a repository link like https://github.com/expressjs/express.");
  }
  return match[1] + "/" + repo;
}

const extensions = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs", ".json"];

export function resolveImports(file: RepoFile, paths: Set<string>) {
  if (!file.source || !/\.[cm]?[jt]sx?$/i.test(file.path)) return [];
  const found = new Set<string>();
  const { importedFiles } = ts.preProcessFile(file.source, true, true);
  for (const { fileName } of importedFiles) {
    const bases = fileName.startsWith(".")
      ? [posix.join(posix.dirname(file.path), fileName)]
      : fileName.startsWith("@/") ? ["src/" + fileName.slice(2), fileName.slice(2)] : [];
    for (const base of bases) {
      const stem = base.replace(/\.[cm]?jsx?$/, "");
      const target = [base, ...extensions.map(ext => stem + ext),
        ...extensions.map(ext => posix.join(base, "index" + ext))].find(path => paths.has(path));
      if (target) {
        found.add(target);
        break;
      }
    }
  }
  return [...found];
}

const MB = 1024 * 1024;
const tooLarge = "This repository exceeds the 25 MB download or 10,000 archive entry limit. Try a smaller project.";

export async function analyzeArchive(data: Buffer, signal: AbortSignal) {
  const zip = await fromBufferPromise(data, { lazyEntries: true });
  const files: RepoFile[] = [];
  let remaining = 4 * MB;
  try {
    if (zip.entryCount > 10000) throw new ImportError(tooLarge);
    for await (const entry of zip.eachEntry()) {
      signal.throwIfAborted();
      const path = entry.fileName.split("/").slice(1).join("/");
      if (!path || path.endsWith("/") || /(^|\/)(node_modules|\.next|dist|coverage|build)\//.test(path)) continue;
      const file: RepoFile = { path, source: null, imports: [] };
      files.push(file);
      if (entry.uncompressedSize > Math.min(remaining, 128 * 1024) ||
          /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|pdf|zip|mp4|lock|map|min\.js)$/i.test(path)) continue;
      const stream = await zip.openReadStreamPromise(entry);
      const chunks: Buffer[] = [];
      for await (const chunk of stream) chunks.push(chunk);
      const bytes = Buffer.concat(chunks);
      remaining -= bytes.length;
      if (!bytes.includes(0)) file.source = bytes.toString("utf8");
    }
  } finally {
    zip.close();
  }
  if (!files.length) throw new ImportError("No files to explore on the default branch.");
  const paths = new Set(files.map(file => file.path));
  for (const file of files) file.imports = resolveImports(file, paths);
  return files;
}

export async function loadRepository(input: string) {
  const name = repositoryName(input);
  const signal = AbortSignal.timeout(25000);
  try {
    const response = await fetch("https://codeload.github.com/" + name + "/zip/HEAD", {
      cache: "no-store", redirect: "error", signal,
    });
    if (response.status === 404) throw new ImportError("Repository unavailable. Check the URL and make sure the repository is public and has a commit.");
    if (!response.ok || !response.body) throw new ImportError("GitHub could not provide this repository. Try again later.");
    const chunks: Buffer[] = [];
    let size = 0;
    const reader = response.body.getReader();
    while (true) {
      const { done, value: chunk } = await reader.read();
      if (done) break;
      size += chunk.length;
      if (size > 25 * MB) {
        await reader.cancel();
        throw new ImportError(tooLarge);
      }
      chunks.push(Buffer.from(chunk));
    }
    return { name, files: await analyzeArchive(Buffer.concat(chunks), signal) };
  } catch (error) {
    if (error instanceof ImportError) throw error;
    throw new ImportError(signal.aborted ? "Download timed out. Try a smaller repository." : "Could not read the GitHub archive. Please try again.");
  }
}

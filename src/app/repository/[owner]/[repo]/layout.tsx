import { loadRepository, ImportError } from "@/lib/repository";
import { RepositoryBrowser } from "../../browser";
import { ImportScreen } from "../../import-screen";

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ owner: string; repo: string }>;
}) {
  const { owner, repo } = await params;
  const url = "https://github.com/" + owner + "/" + repo;
  try {
    const data = await loadRepository(url);
    return <RepositoryBrowser {...data}>{children}</RepositoryBrowser>;
  } catch (error) {
    if (!(error instanceof ImportError)) throw error;
    return <ImportScreen initial={url} error={error.message} />;
  }
}

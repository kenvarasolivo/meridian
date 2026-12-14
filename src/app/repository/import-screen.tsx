import Link from "next/link";
import { MeridianMark } from "@/components/icons";
import { RepositoryForm } from "@/components/repository-form";
export function ImportScreen({
  initial,
  error,
}: {
  initial?: string;
  error?: string;
}) {
  return (
    <main className="repo-import">
      <Link className="brand" href="/">
        <MeridianMark />
        meridian.
      </Link>
      <h1>Explore a public repository</h1>
      <RepositoryForm initial={initial} />
      {error && <p role="alert">{error}</p>}
      <Link href="/explore">Open the demo</Link>
    </main>
  );
}

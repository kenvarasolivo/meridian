import Link from "next/link";
import { Suspense } from "react";
import { MeridianMark } from "@/components/icons";
import { RepositoryForm } from "@/components/repository-form";
import { ImportError, loadRepository } from "@/lib/repository";
import { RepositoryBrowser } from "./browser";
import "./repository.css";

async function Result({ url }: { url: string }) {
  try {
    const repo = await loadRepository(url);
    return <RepositoryBrowser {...repo} />;
  } catch (error) {
    if (!(error instanceof ImportError)) throw error;
    return <p className="repo-message" role="alert">{error.message}</p>;
  }
}

export default async function RepositoryPage({ searchParams }: {
  searchParams: Promise<{ url?: string | string[] }>;
}) {
  const params = await searchParams;
  const url = typeof params.url === "string" ? params.url : "";
  return (
    <main className="repository">
      <header>
        <Link href="/"><MeridianMark size={26} />meridian.</Link>
        <RepositoryForm initial={url} />
      </header>
      <Suspense key={url} fallback={<p className="repo-message" role="status">Reading the default branch and mapping imports…</p>}>
        <Result url={url} />
      </Suspense>
    </main>
  );
}

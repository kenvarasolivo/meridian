import { redirect } from "next/navigation";
import { repositoryName, ImportError } from "@/lib/repository";
import { ImportScreen } from "./import-screen";

export default async function RepositoryPage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string | string[] }>;
}) {
  const { url } = await searchParams;
  if (typeof url !== "string") return <ImportScreen />;
  let name;
  try {
    name = repositoryName(url);
  } catch (error) {
    if (!(error instanceof ImportError)) throw error;
    return <ImportScreen initial={url} error={error.message} />;
  }
  redirect("/repository/" + name);
}

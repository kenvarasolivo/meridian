import { Github, ArrowRight } from "lucide-react";

export function RepositoryForm({ initial = "" }: { initial?: string }) {
  return (
    <form className="repo-form" action="/repository">
      <Github size={18} />
      <input name="url" required maxLength={500} defaultValue={initial}
        aria-label="Public GitHub repository URL" placeholder="github.com/owner/repo"
        autoCapitalize="none" spellCheck={false} />
      <button className="landing-button button-primary">Explore <ArrowRight size={16} /></button>
    </form>
  );
}

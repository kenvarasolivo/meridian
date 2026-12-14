import "./repository.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="workspace-theme repo-dashboard">{children}</div>;
}

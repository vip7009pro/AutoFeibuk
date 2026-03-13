import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/auth";

export function Layout() {
  const navigate = useNavigate();
  const setToken = useAuthStore((s) => s.setToken);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="border-b border-slate-800">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="font-semibold">AutoFeibuk</div>
          <div className="flex items-center gap-3 text-sm">
            <Link className="text-slate-200 hover:text-white" to="/">Dashboard</Link>
            <Link className="text-slate-200 hover:text-white" to="/managed-pages">Managed Pages</Link>
            <Link className="text-slate-200 hover:text-white" to="/sources">Source Pages</Link>
            <Link className="text-slate-200 hover:text-white" to="/automation">Automation</Link>
            <Link className="text-slate-200 hover:text-white" to="/scan">Scan</Link>
            <Link className="text-slate-200 hover:text-white" to="/history">History</Link>
            <button
              className="rounded bg-slate-800 px-3 py-1 hover:bg-slate-700"
              onClick={() => {
                setToken(null);
                navigate("/login");
              }}
            >
              Logout
            </button>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </div>
    </div>
  );
}

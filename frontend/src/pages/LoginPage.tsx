import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAuthStore } from "../store/auth";

export function LoginPage() {
  const navigate = useNavigate();
  const setToken = useAuthStore((s) => s.setToken);
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-md items-center px-4">
        <div className="w-full rounded-lg border border-slate-800 bg-slate-900 p-6">
          <div className="text-xl font-semibold">Login</div>
          <div className="mt-4 space-y-3">
            <input
              className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
            />
            <input
              className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              placeholder="Password"
            />
            {error ? <div className="text-sm text-red-300">{error}</div> : null}
            <button
              className="w-full rounded bg-indigo-600 px-3 py-2 font-medium hover:bg-indigo-500 disabled:opacity-60"
              disabled={loading}
              onClick={async () => {
                setError(null);
                setLoading(true);
                try {
                  const resp = await api.post("/auth/login", { email, password });
                  setToken(resp.data.token);
                  navigate("/");
                } catch {
                  setError("Invalid credentials");
                } finally {
                  setLoading(false);
                }
              }}
            >
              Sign in
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

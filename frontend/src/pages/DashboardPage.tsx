import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../api/client";

export function DashboardPage() {
  const managedPages = useQuery({
    queryKey: ["managed-pages"],
    queryFn: async () => (await api.get("/managed-pages")).data.pages
  });

  const reposts = useQuery({
    queryKey: ["reposts"],
    queryFn: async () => (await api.get("/reposts")).data.reposts
  });

  const fbLogin = useMutation({
    mutationFn: async () => {
      return (await api.post("/facebook/login", {})).data as { ok: boolean; jobId?: string; name?: string };
    }
  });

  return (
    <div className="space-y-6">
      <div className="text-2xl font-semibold">Dashboard</div>

      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <button
          className="rounded bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-60"
          onClick={() => fbLogin.mutate()}
          disabled={fbLogin.isPending}
        >
          {fbLogin.isPending ? "Requesting Facebook login..." : "Login Facebook"}
        </button>
        {fbLogin.isSuccess ? (
          <div className="text-sm text-green-400">
            Queued. jobId={String(fbLogin.data?.jobId ?? "")}
          </div>
        ) : null}
        {fbLogin.isError ? (
          <div className="text-sm text-red-400">
            Failed to enqueue login job.
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded border border-slate-800 bg-slate-900 p-4">
          <div className="text-sm text-slate-300">Managed pages</div>
          <div className="mt-2 text-2xl font-semibold">{managedPages.data?.length ?? 0}</div>
        </div>
        <div className="rounded border border-slate-800 bg-slate-900 p-4">
          <div className="text-sm text-slate-300">Total reposts</div>
          <div className="mt-2 text-2xl font-semibold">{reposts.data?.length ?? 0}</div>
        </div>
        <div className="rounded border border-slate-800 bg-slate-900 p-4">
          <div className="text-sm text-slate-300">Running jobs</div>
          <div className="mt-2 text-2xl font-semibold">
            {(managedPages.data ?? []).filter((p: any) => p.automationJob?.status === "running").length}
          </div>
        </div>
      </div>
    </div>
  );
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";

export function AutomationMonitorPage() {
  const qc = useQueryClient();
  const pages = useQuery({
    queryKey: ["managed-pages"],
    queryFn: async () => (await api.get("/managed-pages")).data.pages
  });

  const status = useQuery({
    queryKey: ["status"],
    queryFn: async () => (await api.get("/status")).data,
    refetchInterval: 3000
  });

  const startAll = useMutation({
    mutationFn: async () => (await api.post("/automation/start-all")).data,
    onSuccess: async () => qc.invalidateQueries({ queryKey: ["managed-pages"] })
  });

  const pauseAll = useMutation({
    mutationFn: async () => (await api.post("/automation/pause-all")).data,
    onSuccess: async () => qc.invalidateQueries({ queryKey: ["managed-pages"] })
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="text-2xl font-semibold">Automation Monitor</div>
        <div className="flex gap-2">
          <button
            className="rounded bg-indigo-600 px-3 py-2 text-sm font-medium hover:bg-indigo-500"
            onClick={() => startAll.mutate()}
          >
            Run All
          </button>
          <button
            className="rounded bg-slate-800 px-3 py-2 text-sm font-medium hover:bg-slate-700"
            onClick={() => pauseAll.mutate()}
          >
            Pause All
          </button>
        </div>
      </div>

      <div className="rounded border border-slate-800 bg-slate-900 p-4">
        <div className="text-sm font-medium text-slate-200">System status</div>
        {status.isLoading ? <div className="mt-2 text-sm text-slate-300">Loading...</div> : null}
        {status.isError ? (
          <div className="mt-2 text-sm text-red-400">Failed to load status (backend auth required).</div>
        ) : null}
        {status.data?.queues ? (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {Object.entries(status.data.queues).map(([name, counts]: any) => (
              <div key={name} className="rounded border border-slate-800 bg-slate-950 p-3 text-sm">
                <div className="font-medium text-slate-200">{name}</div>
                <div className="mt-1 text-slate-300">
                  waiting: {counts.waiting ?? 0} | active: {counts.active ?? 0} | failed: {counts.failed ?? 0} | completed:{" "}
                  {counts.completed ?? 0}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="space-y-2">
        {(pages.data ?? []).map((p: any) => (
          <div key={p.id} className="rounded border border-slate-800 bg-slate-900 p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">{p.pageName}</div>
                <div className="text-sm text-slate-300">
                  status: {p.automationJob?.status ?? "paused"} | every {p.automationJob?.scanIntervalSeconds ?? 300}s
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";

export function ManagedPagesPage() {
  const qc = useQueryClient();
  const [manualScanJobByPage, setManualScanJobByPage] = useState<Record<string, string>>({});
  const pages = useQuery({
    queryKey: ["managed-pages"],
    queryFn: async () => (await api.get("/managed-pages")).data.pages
  });

  const [facebookPageId, setFacebookPageId] = useState("");
  const [pageName, setPageName] = useState("");
  const [intervalDrafts, setIntervalDrafts] = useState<Record<string, string>>({});

  const create = useMutation({
    mutationFn: async () => {
      return (await api.post("/managed-pages", { facebookPageId, pageName, pageType: "page" })).data.page;
    },
    onSuccess: async () => {
      setFacebookPageId("");
      setPageName("");
      await qc.invalidateQueries({ queryKey: ["managed-pages"] });
    }
  });

  const start = useMutation({
    mutationFn: async (id: string) => (await api.post(`/automation/start/${id}`)).data,
    onSuccess: async () => qc.invalidateQueries({ queryKey: ["managed-pages"] })
  });

  const pause = useMutation({
    mutationFn: async (id: string) => (await api.post(`/automation/pause/${id}`)).data,
    onSuccess: async () => qc.invalidateQueries({ queryKey: ["managed-pages"] })
  });

  const updateInterval = useMutation({
    mutationFn: async (p: { id: string; scanIntervalSeconds: number }) => {
      return (await api.patch(`/managed-pages/${p.id}`, { scanIntervalSeconds: p.scanIntervalSeconds })).data;
    },
    onSuccess: async () => qc.invalidateQueries({ queryKey: ["managed-pages"] })
  });

  const switchIdentity = useMutation({
    mutationFn: async (p: { facebookPageId: string }) => {
      return (await api.post(`/facebook/switch-identity`, { facebookPageId: p.facebookPageId })).data;
    }
  });

  const manualScan = useMutation({
    mutationFn: async (p: { managedPageId: string }) => {
      return (await api.post(`/manual/scan`, p)).data;
    },
    onSuccess: async (data, vars) => {
      const jobId = String(data?.jobId ?? "");
      if (jobId) {
        setManualScanJobByPage((m) => ({ ...m, [vars.managedPageId]: jobId }));
      }
      await qc.invalidateQueries({ queryKey: ["status"] });
    }
  });

  const manualScanStatus = useQuery({
    queryKey: ["manual-scan-status", manualScanJobByPage],
    queryFn: async () => {
      const entries = Object.entries(manualScanJobByPage);
      const results: Record<string, any> = {};
      for (const [managedPageId, jobId] of entries) {
        try {
          const r = await api.get(`/manual/job`, { params: { queue: "scanQueue", jobId } });
          results[managedPageId] = r.data;
        } catch (e: any) {
          results[managedPageId] = { ok: false, error: e?.response?.data?.error ?? "unknown" };
        }
      }
      return results;
    },
    enabled: Object.keys(manualScanJobByPage).length > 0,
    refetchInterval: 1500
  });

  const rows = useMemo(() => pages.data ?? [], [pages.data]);

  return (
    <div className="space-y-6">
      <div className="text-2xl font-semibold">Managed Pages</div>

      <div className="rounded border border-slate-800 bg-slate-900 p-4">
        <div className="text-sm font-medium text-slate-200">Add managed page</div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            className="rounded border border-slate-700 bg-slate-950 px-3 py-2"
            value={facebookPageId}
            onChange={(e) => setFacebookPageId(e.target.value)}
            placeholder="facebook_page_id"
          />
          <input
            className="rounded border border-slate-700 bg-slate-950 px-3 py-2"
            value={pageName}
            onChange={(e) => setPageName(e.target.value)}
            placeholder="Page name"
          />
          <button
            className="rounded bg-indigo-600 px-3 py-2 font-medium hover:bg-indigo-500 disabled:opacity-60"
            disabled={create.isPending || !facebookPageId || !pageName}
            onClick={() => create.mutate()}
          >
            Add
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded border border-slate-800">
        <table className="w-full text-sm">
          <thead className="bg-slate-900 text-left text-slate-200">
            <tr>
              <th className="px-4 py-3">Page Name</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Interval</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 bg-slate-950">
            {rows.map((p: any) => (
              <tr key={p.id}>
                <td className="px-4 py-3">{p.pageName}</td>
                <td className="px-4 py-3">{p.automationJob?.status ?? "paused"}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <input
                      className="w-24 rounded border border-slate-700 bg-slate-950 px-2 py-1"
                      type="number"
                      min={60}
                      max={86400}
                      value={intervalDrafts[p.id] ?? String(p.automationJob?.scanIntervalSeconds ?? 300)}
                      onChange={(e) => setIntervalDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                    />
                    <span className="text-slate-300">s</span>
                    <button
                      className="rounded bg-slate-800 px-2 py-1 text-xs hover:bg-slate-700 disabled:opacity-60"
                      disabled={updateInterval.isPending}
                      onClick={() => {
                        const raw = intervalDrafts[p.id] ?? String(p.automationJob?.scanIntervalSeconds ?? 300);
                        const n = Number(raw);
                        if (!Number.isFinite(n) || !Number.isInteger(n)) return;
                        updateInterval.mutate({ id: p.id, scanIntervalSeconds: n });
                      }}
                    >
                      Save
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    className="mr-2 rounded bg-slate-800 px-3 py-1 hover:bg-slate-700 disabled:opacity-60"
                    disabled={manualScan.isPending}
                    onClick={() => manualScan.mutate({ managedPageId: p.id })}
                  >
                    Manual Scan
                  </button>
                  {manualScanJobByPage[p.id] ? (
                    <div className="mr-2 inline-block align-middle text-left">
                      <div className="text-xs text-slate-400">
                        {(() => {
                          const st = (manualScanStatus.data as any)?.[p.id];
                          const state = st?.state ?? "unknown";
                          const prog = st?.progress;
                          const phase = typeof prog === "object" && prog ? prog.phase : null;
                          const reason = st?.failedReason;
                          const base = `scan: ${state}${phase ? `/${phase}` : ""}`;
                          return reason ? `${base} (${reason})` : base;
                        })()}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        {(() => {
                          const st = (manualScanStatus.data as any)?.[p.id];
                          const prog = st?.progress;
                          if (!prog || typeof prog !== "object") return null;
                          const d = prog.postsDetected ?? 0;
                          const c = prog.postsCreated ?? 0;
                          const s = prog.postsSkippedExisting ?? 0;
                          return `detected: ${d} | new: ${c} | skipped: ${s}`;
                        })()}
                      </div>
                      <div className="mt-1 max-w-[520px] text-xs text-slate-300">
                        {(() => {
                          const st = (manualScanStatus.data as any)?.[p.id];
                          const prog = st?.progress;
                          const previews = prog?.previews;
                          if (!Array.isArray(previews) || previews.length === 0) return null;
                          return (
                            <div className="space-y-1">
                              {previews.slice(0, 5).map((x: any, idx: number) => (
                                <div key={idx} className="truncate">
                                  {x.contentPreview}
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  ) : null}
                  <button
                    className="mr-2 rounded bg-slate-800 px-3 py-1 hover:bg-slate-700 disabled:opacity-60"
                    disabled={switchIdentity.isPending}
                    onClick={() => switchIdentity.mutate({ facebookPageId: p.facebookPageId })}
                  >
                    Switch Identity
                  </button>
                  {p.automationJob?.status === "running" ? (
                    <button
                      className="rounded bg-slate-800 px-3 py-1 hover:bg-slate-700"
                      onClick={() => pause.mutate(p.id)}
                    >
                      Pause
                    </button>
                  ) : (
                    <button
                      className="rounded bg-indigo-600 px-3 py-1 hover:bg-indigo-500"
                      onClick={() => start.mutate(p.id)}
                    >
                      Run
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

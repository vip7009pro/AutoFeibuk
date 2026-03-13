import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";

function FbImage({ url }: { url: string }) {
  const img = useQuery({
    queryKey: ["fb-image", url],
    queryFn: async () => {
      const r = await api.get("/media/fb-image", {
        params: { url },
        responseType: "blob"
      });
      return r.data as any;
    },
    staleTime: 60_000,
    retry: 1
  });

  const [src, setSrc] = useState<string>("");

  useEffect(() => {
    if (!img.data) return;
    const u = globalThis.URL.createObjectURL(img.data);
    setSrc(u);
    return () => globalThis.URL.revokeObjectURL(u);
  }, [img.data]);

  if (img.isError) {
    return <div className="flex h-32 items-center justify-center rounded bg-slate-950 text-xs text-slate-500">img error</div>;
  }
  if (!src) {
    return <div className="flex h-32 items-center justify-center rounded bg-slate-950 text-xs text-slate-500">loading...</div>;
  }

  return <img src={src} className="h-32 w-full rounded object-cover" loading="lazy" />;
}

export function ScanPage() {
  const qc = useQueryClient();
  const [managedPageId, setManagedPageId] = useState<string>("");
  const [scanJobId, setScanJobId] = useState<string>("");

  const managedPages = useQuery({
    queryKey: ["managed-pages"],
    queryFn: async () => (await api.get("/managed-pages")).data.pages
  });

  const manualScan = useMutation({
    mutationFn: async (p: { managedPageId: string }) => (await api.post("/manual/scan", p)).data,
    onSuccess: async (data) => {
      const jid = String(data?.jobId ?? "");
      if (jid) setScanJobId(jid);
      await qc.invalidateQueries({ queryKey: ["status"] });
    }
  });

  const scanStatus = useQuery({
    queryKey: ["scan-job", scanJobId],
    queryFn: async () => (await api.get("/manual/job", { params: { queue: "scanQueue", jobId: scanJobId } })).data,
    enabled: Boolean(scanJobId),
    refetchInterval: 1500
  });

  const posts = useQuery({
    queryKey: ["posts", managedPageId],
    queryFn: async () => (await api.get("/posts", { params: managedPageId ? { managedPageId } : {} })).data.posts,
    refetchInterval: 5000
  });

  const pageOptions = useMemo(() => managedPages.data ?? [], [managedPages.data]);

  return (
    <div className="space-y-6">
      <div className="text-2xl font-semibold">Scan</div>

      <div className="rounded border border-slate-800 bg-slate-900 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:items-center">
          <select
            className="rounded border border-slate-700 bg-slate-950 px-3 py-2"
            value={managedPageId}
            onChange={(e) => {
              setManagedPageId(e.target.value);
              setScanJobId("");
            }}
          >
            <option value="">All managed pages</option>
            {pageOptions.map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.pageName}
              </option>
            ))}
          </select>

          <button
            className="rounded bg-indigo-600 px-3 py-2 font-medium hover:bg-indigo-500 disabled:opacity-60"
            disabled={!managedPageId || manualScan.isPending}
            onClick={() => manualScan.mutate({ managedPageId })}
          >
            {manualScan.isPending ? "Scanning..." : "Scan now"}
          </button>

          <button
            className="rounded bg-slate-800 px-3 py-2 font-medium hover:bg-slate-700"
            onClick={() => qc.invalidateQueries({ queryKey: ["posts"] })}
          >
            Refresh posts
          </button>
        </div>

        {scanJobId ? (
          <div className="mt-3 text-sm text-slate-200">
            <div className="text-xs text-slate-400">jobId={scanJobId}</div>
            <div className="mt-1">
              {(() => {
                const st: any = scanStatus.data;
                if (!st) return "status: (loading)";
                const state = st.state ?? "unknown";
                const prog = st.progress;
                const phase = typeof prog === "object" && prog ? prog.phase : null;
                const reason = st.failedReason;
                const base = `status: ${state}${phase ? `/${phase}` : ""}`;
                return reason ? `${base} (${reason})` : base;
              })()}
            </div>
            {(() => {
              const prog: any = (scanStatus.data as any)?.progress;
              if (!prog || typeof prog !== "object") return null;
              return (
                <div className="mt-2 text-xs text-slate-300">
                  <div>
                    sources: {prog.sourcesDone ?? 0}/{prog.sourcesTotal ?? 0}
                  </div>
                  <div>
                    detected: {prog.postsDetected ?? 0} | new: {prog.postsCreated ?? 0} | skipped: {prog.postsSkippedExisting ?? 0}
                  </div>
                  {Array.isArray(prog.previews) && prog.previews.length > 0 ? (
                    <div className="mt-2 space-y-1">
                      {prog.previews.slice(0, 10).map((x: any, idx: number) => (
                        <div key={idx} className="truncate">
                          {x.contentPreview}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })()}
          </div>
        ) : null}
      </div>

      <div className="space-y-3">
        {(posts.data ?? []).map((p: any) => (
          <div key={p.id} className="rounded border border-slate-800 bg-slate-900 p-4">
            <div className="text-sm text-slate-300">{p.sourcePage?.sourcePageName}</div>

            <div className="mt-2 whitespace-pre-wrap text-sm text-slate-100">{p.originalContent}</div>

            {Array.isArray(p.imageUrls) && p.imageUrls.length > 0 ? (
              <div className="mt-3">
                <div className="text-xs font-medium text-slate-200">Images</div>
                <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">
                  {p.imageUrls.slice(0, 12).map((u: string) => (
                    <a key={u} href={u} target="_blank" rel="noreferrer" className="block">
                      <FbImage url={u} />
                    </a>
                  ))}
                </div>
                <div className="mt-2 space-y-1 text-xs text-slate-400">
                  {p.imageUrls.slice(0, 12).map((u: string) => (
                    <div key={u} className="truncate">
                      {u}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mt-3 text-xs text-slate-400">{new Date(p.createdAt).toLocaleString()}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

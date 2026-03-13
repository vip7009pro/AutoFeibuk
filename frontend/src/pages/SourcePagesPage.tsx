import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";

export function SourcePagesPage() {
  const qc = useQueryClient();

  const pages = useQuery({
    queryKey: ["managed-pages"],
    queryFn: async () => (await api.get("/managed-pages")).data.pages
  });

  const [managedPageId, setManagedPageId] = useState<string>("");
  const [sourcePageUrl, setSourcePageUrl] = useState("");
  const [sourcePageName, setSourcePageName] = useState("");

  const sources = useQuery({
    queryKey: ["sources", managedPageId],
    queryFn: async () => (await api.get("/sources", { params: { managedPageId } })).data.sources,
    enabled: Boolean(managedPageId)
  });

  const create = useMutation({
    mutationFn: async () => {
      return (await api.post("/sources", { managedPageId, sourcePageUrl, sourcePageName })).data.source;
    },
    onSuccess: async () => {
      setSourcePageUrl("");
      setSourcePageName("");
      await qc.invalidateQueries({ queryKey: ["sources", managedPageId] });
    }
  });

  const del = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/sources/${id}`)).data,
    onSuccess: async () => qc.invalidateQueries({ queryKey: ["sources", managedPageId] })
  });

  const managedOptions = useMemo(() => pages.data ?? [], [pages.data]);

  return (
    <div className="space-y-6">
      <div className="text-2xl font-semibold">Source Pages</div>

      <div className="rounded border border-slate-800 bg-slate-900 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <select
            className="rounded border border-slate-700 bg-slate-950 px-3 py-2"
            value={managedPageId}
            onChange={(e) => setManagedPageId(e.target.value)}
          >
            <option value="">Select managed page</option>
            {managedOptions.map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.pageName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {managedPageId ? (
        <div className="space-y-4">
          <div className="rounded border border-slate-800 bg-slate-900 p-4">
            <div className="text-sm font-medium text-slate-200">Add source page</div>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                className="rounded border border-slate-700 bg-slate-950 px-3 py-2"
                value={sourcePageUrl}
                onChange={(e) => setSourcePageUrl(e.target.value)}
                placeholder="https://facebook.com/..."
              />
              <input
                className="rounded border border-slate-700 bg-slate-950 px-3 py-2"
                value={sourcePageName}
                onChange={(e) => setSourcePageName(e.target.value)}
                placeholder="Source page name"
              />
              <button
                className="rounded bg-indigo-600 px-3 py-2 font-medium hover:bg-indigo-500 disabled:opacity-60"
                disabled={create.isPending || !sourcePageUrl}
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
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">URL</th>
                  <th className="px-4 py-3">Active</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950">
                {(sources.data ?? []).map((s: any) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3">{s.sourcePageName}</td>
                    <td className="px-4 py-3">{s.sourcePageUrl}</td>
                    <td className="px-4 py-3">{s.active ? "yes" : "no"}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        className="rounded bg-slate-800 px-3 py-1 hover:bg-slate-700"
                        onClick={() => del.mutate(s.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

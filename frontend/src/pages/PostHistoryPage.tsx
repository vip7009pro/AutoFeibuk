import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";

export function PostHistoryPage() {
  const qc = useQueryClient();
  const posts = useQuery({
    queryKey: ["posts"],
    queryFn: async () => (await api.get("/posts")).data.posts
  });

  const manualRewrite = useMutation({
    mutationFn: async (p: { postId: string }) => (await api.post("/manual/rewrite", p)).data,
    onSuccess: async () => qc.invalidateQueries({ queryKey: ["posts"] })
  });

  const manualRepost = useMutation({
    mutationFn: async (p: { managedPageId: string; postId: string }) => (await api.post("/manual/repost", p)).data,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["posts"] });
      await qc.invalidateQueries({ queryKey: ["reposts"] });
    }
  });

  return (
    <div className="space-y-6">
      <div className="text-2xl font-semibold">Post History</div>

      <div className="space-y-3">
        {(posts.data ?? []).map((p: any) => (
          <div key={p.id} className="rounded border border-slate-800 bg-slate-900 p-4">
            <div className="text-sm text-slate-300">{p.sourcePage.sourcePageName}</div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                className="rounded bg-slate-800 px-3 py-1 text-xs hover:bg-slate-700 disabled:opacity-60"
                disabled={manualRewrite.isPending}
                onClick={() => manualRewrite.mutate({ postId: p.id })}
              >
                Manual Rewrite
              </button>
              <button
                className="rounded bg-indigo-600 px-3 py-1 text-xs hover:bg-indigo-500 disabled:opacity-60"
                disabled={manualRepost.isPending || !p.sourcePage?.managedPageId}
                onClick={() => manualRepost.mutate({ managedPageId: p.sourcePage.managedPageId, postId: p.id })}
              >
                Manual Repost
              </button>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <div className="text-xs font-medium text-slate-200">Original</div>
                <div className="mt-1 whitespace-pre-wrap text-sm text-slate-100">{p.originalContent}</div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-200">Rewritten</div>
                <div className="mt-1 whitespace-pre-wrap text-sm text-slate-100">{p.rewrittenContent ?? "(pending)"}</div>
              </div>
            </div>
            <div className="mt-3 text-xs text-slate-400">
              {new Date(p.createdAt).toLocaleString()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

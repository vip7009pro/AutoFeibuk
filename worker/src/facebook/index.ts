import { createMockFacebookAdapter } from "./mockAdapter.js";
import { createPlaywrightFacebookAdapter } from "./playwrightAdapter.js";
import type { FacebookAdapter, FacebookAdapterContext } from "./types.js";

export function createFacebookAdapter(ctx?: FacebookAdapterContext): FacebookAdapter {
  const mode = process.env.FB_MODE ?? "mock";
  if (mode === "mock") return createMockFacebookAdapter();
  if (!ctx) throw new Error("facebook_adapter_context_missing");
  return createPlaywrightFacebookAdapter(ctx);
}

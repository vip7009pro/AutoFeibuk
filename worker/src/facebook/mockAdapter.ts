import crypto from "crypto";
import type { FacebookAdapter, FbDetectedPost, FbManagedPage } from "./types.js";

function stableHash(input: string) {
  return crypto.createHash("sha256").update(input).digest("hex").slice(0, 12);
}

export function createMockFacebookAdapter(): FacebookAdapter {
  return {
    async fetchManagedPages(): Promise<FbManagedPage[]> {
      return [
        { facebookPageId: "mock_page_1", pageName: "Tech News VN", pageType: "page" },
        { facebookPageId: "mock_page_2", pageName: "Gadget Daily", pageType: "page" }
      ];
    },

    async scanSourcePage(sourcePageUrl: string): Promise<FbDetectedPost[]> {
      const nowBucket = Math.floor(Date.now() / (5 * 60 * 1000));
      const facebookPostId = `mock_${stableHash(sourcePageUrl)}_${nowBucket}`;
      return [
        {
          facebookPostId,
          content: `Samsung vừa ra mắt dòng điện thoại mới. (${sourcePageUrl})`
        }
      ];
    },

    async repostToManagedPage(facebookPageId: string, content: string) {
      return {
        facebookRepostId: `mock_repost_${stableHash(facebookPageId + content + Date.now().toString())}`
      };
    }
  };
}

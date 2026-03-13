export type FbDetectedPost = {
  facebookPostId: string;
  content: string;
  images?: string[];
};

export type FbManagedPage = {
  facebookPageId: string;
  pageName: string;
  pageType: "page" | "profile";
};

export type FacebookAdapterContext = {
  userId: string;
};

export type FacebookAdapter = {
  scanSourcePage: (sourcePageUrl: string) => Promise<FbDetectedPost[]>;
  repostToManagedPage: (
    facebookPageId: string,
    content: string,
    opts?: { pageName?: string; imageUrls?: string[] }
  ) => Promise<{ facebookRepostId: string }>;
  fetchManagedPages: () => Promise<FbManagedPage[]>;
};

import { LearningFormat, StudyResource } from "@/types/monodot";

export const CURATED_CP_RESOURCES: StudyResource[] = [
  // Dynamic Programming
  {
    id: "dp-usaco-intro",
    source: "USACO Guide",
    kind: "article",
    title: "Introduction to DP & State Transitions",
    durationLabel: "12 min read • Guide",
    url: "https://usaco.guide/gold/intro-dp",
    tag: "dp",
  },
  {
    id: "dp-errichto-video",
    source: "YouTube",
    kind: "video",
    title: "Dynamic Programming Lecture #1 — Errichto Competitive Programming",
    durationLabel: "24 min watch • Video",
    url: "https://www.youtube.com/results?search_query=Errichto+Dynamic+Programming+lecture",
    tag: "dp",
  },
  {
    id: "dp-knapsack-cpalgo",
    source: "CP-Algorithms",
    kind: "article",
    title: "Knapsack, Subset Sum & Bitset Optimizations",
    durationLabel: "10 min read • Article",
    url: "https://cp-algorithms.com/dynamic_programming/knapsack.html",
    tag: "dp",
  },
  // Trees & Rerooting
  {
    id: "trees-usaco-dp",
    source: "USACO Guide",
    kind: "article",
    title: "DP on Trees & All-Roots (Rerooting) Technique",
    durationLabel: "14 min read • Guide",
    url: "https://usaco.guide/gold/dp-trees",
    tag: "trees",
  },
  {
    id: "trees-reroot-yt",
    source: "YouTube",
    kind: "video",
    title: "Rerooting DP on Trees — Div.2 D Complete Guide",
    durationLabel: "18 min watch • Video",
    url: "https://www.youtube.com/results?search_query=Rerooting+DP+on+Trees+Codeforces+tutorial",
    tag: "trees",
  },
  // Bitmasks
  {
    id: "bitmasks-cpalgo",
    source: "CP-Algorithms",
    kind: "article",
    title: "Bitwise XOR Prefix & Greedy Invariants",
    durationLabel: "8 min read • Article",
    url: "https://cp-algorithms.com/algebra/bit-manipulation.html",
    tag: "bitmasks",
  },
  {
    id: "bitmasks-yt",
    source: "YouTube",
    kind: "video",
    title: "Bitmask Tricks & Prefix XOR Patterns for Codeforces",
    durationLabel: "16 min watch • Video",
    url: "https://www.youtube.com/results?search_query=Codeforces+Bitwise+XOR+tricks+competitive+programming",
    tag: "bitmasks",
  },
  // Greedy & Constructive
  {
    id: "greedy-usaco",
    source: "USACO Guide",
    kind: "article",
    title: "Greedy Algorithms with Sorting & Exchange Arguments",
    durationLabel: "11 min read • Guide",
    url: "https://usaco.guide/silver/greedy-sorting",
    tag: "greedy",
  },
  {
    id: "greedy-colin-yt",
    source: "YouTube",
    kind: "video",
    title: "How to Prove & Solve Div.2 C/D Greedy & Constructives",
    durationLabel: "21 min watch • Video",
    url: "https://www.youtube.com/results?search_query=Colin+Galen+Greedy+Constructive+Codeforces",
    tag: "greedy",
  },
  {
    id: "constructive-usaco",
    source: "USACO Guide",
    kind: "article",
    title: "Ad-Hoc & Constructive Invariants Blueprint",
    durationLabel: "9 min read • Guide",
    url: "https://usaco.guide/bronze/ad-hoc",
    tag: "constructive algorithms",
  },
  // Graphs & DFS/BFS
  {
    id: "graphs-cpalgo-bfs",
    source: "CP-Algorithms",
    kind: "article",
    title: "Graph Traversals, Connected Components & Cycle Detection",
    durationLabel: "10 min read • Article",
    url: "https://cp-algorithms.com/graph/breadth-first-search.html",
    tag: "graphs",
  },
  {
    id: "graphs-yt",
    source: "YouTube",
    kind: "video",
    title: "Graph Theory Complete Crash Course for Codeforces",
    durationLabel: "28 min watch • Video",
    url: "https://www.youtube.com/results?search_query=Colin+Galen+Graph+Theory+Codeforces",
    tag: "graphs",
  },
  {
    id: "shortest-paths-cpalgo",
    source: "CP-Algorithms",
    kind: "article",
    title: "Dijkstra on Sparse Graphs & 0-1 BFS",
    durationLabel: "9 min read • Article",
    url: "https://cp-algorithms.com/graph/dijkstra_sparse.html",
    tag: "shortest paths",
  },
  // Binary Search & Two Pointers
  {
    id: "bs-usaco",
    source: "USACO Guide",
    kind: "article",
    title: "Binary Search on the Answer & Monotonic Predicates",
    durationLabel: "8 min read • Guide",
    url: "https://usaco.guide/silver/binary-search",
    tag: "binary search",
  },
  {
    id: "bs-cfedu-yt",
    source: "YouTube",
    kind: "video",
    title: "Binary Search Invariants (No More Off-By-One Errors)",
    durationLabel: "15 min watch • Video",
    url: "https://www.youtube.com/results?search_query=Errichto+Binary+Search+tutorial",
    tag: "binary search",
  },
  {
    id: "twopointers-usaco",
    source: "USACO Guide",
    kind: "article",
    title: "Two Pointers & Sliding Window Subarray Invariants",
    durationLabel: "9 min read • Guide",
    url: "https://usaco.guide/silver/two-pointers",
    tag: "two pointers",
  },
  // Number Theory & Math
  {
    id: "nt-cpalgo",
    source: "CP-Algorithms",
    kind: "article",
    title: "Modular Arithmetic, Sieve, GCD & Prime Factorization",
    durationLabel: "12 min read • Article",
    url: "https://cp-algorithms.com/algebra/euclid-algorithm.html",
    tag: "number theory",
  },
  {
    id: "nt-yt",
    source: "YouTube",
    kind: "video",
    title: "Number Theory Essentials for Div. 2 B/C/D",
    durationLabel: "22 min watch • Video",
    url: "https://www.youtube.com/results?search_query=Number+Theory+Competitive+Programming+Codeforces",
    tag: "number theory",
  },
  {
    id: "math-combinatorics",
    source: "CP-Algorithms",
    kind: "article",
    title: "Binomial Coefficients, Counting & Parity Arguments",
    durationLabel: "10 min read • Article",
    url: "https://cp-algorithms.com/combinatorics/binomial-coefficients.html",
    tag: "math",
  },
  // Data Structures
  {
    id: "ds-segtree-cpalgo",
    source: "CP-Algorithms",
    kind: "article",
    title: "Segment Trees, Fenwick Trees & Prefix Structures",
    durationLabel: "14 min read • Article",
    url: "https://cp-algorithms.com/data_structures/segment_tree.html",
    tag: "data structures",
  },
  {
    id: "ds-yt",
    source: "YouTube",
    kind: "video",
    title: "Segment Trees & Fenwick Trees From Scratch",
    durationLabel: "25 min watch • Video",
    url: "https://www.youtube.com/results?search_query=Segment+Tree+Codeforces+EDU+tutorial",
    tag: "data structures",
  },
];

export function selectResourcesForTags(
  tags: string[],
  format: LearningFormat,
  limit = 2
): StudyResource[] {
  const normalized = tags.map((t) => t.toLowerCase());
  let matches = CURATED_CP_RESOURCES.filter((r) =>
    normalized.includes(r.tag.toLowerCase())
  );

  if (matches.length === 0) {
    matches = CURATED_CP_RESOURCES.filter((r) =>
      ["greedy", "dp", "bitmasks", "trees"].includes(r.tag)
    );
  }

  if (format === "video") {
    matches = [
      ...matches.filter((m) => m.kind === "video"),
      ...matches.filter((m) => m.kind === "article"),
    ];
  } else if (format === "docs") {
    matches = [
      ...matches.filter((m) => m.kind === "article"),
      ...matches.filter((m) => m.kind === "video"),
    ];
  } else {
    // Balanced: try 1 article + 1 video
    const articles = matches.filter((m) => m.kind === "article");
    const videos = matches.filter((m) => m.kind === "video");
    const interleaved: StudyResource[] = [];
    const maxLen = Math.max(articles.length, videos.length);
    for (let i = 0; i < maxLen; i++) {
      if (articles[i]) interleaved.push(articles[i]);
      if (videos[i]) interleaved.push(videos[i]);
    }
    matches = interleaved;
  }

  const seen = new Set<string>();
  const result: StudyResource[] = [];
  for (const item of matches) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
    }
    if (result.length >= limit) break;
  }
  return result;
}

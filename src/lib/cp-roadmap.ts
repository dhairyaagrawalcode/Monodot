export interface RoadmapResource {
  title: string;
  creator: string;
  durationOrType: string;
  url: string;
  kind: "video" | "doc";
}

export interface RoadmapProblem {
  problemId: string;
  name: string;
  rating: number;
}

export interface RoadmapTopicNode {
  id: string;
  stageId: number;
  title: string;
  shortTitle: string;
  ratingRange: string;
  estimatedTime: string;
  cfTagKey?: string;
  summary: string;
  keyConcepts: string[];
  videos: RoadmapResource[];
  docs: RoadmapResource[];
  starterProblems: RoadmapProblem[];
  coachPrompt: string;
}

export interface RoadmapStage {
  id: number;
  badge: string;
  title: string;
  ratingBand: string;
  subtitle: string;
  topicIds: string[];
}

export const CP_ROADMAP_STAGES: RoadmapStage[] = [
  {
    id: 1,
    badge: "STAGE 1",
    title: "Foundations & First Contests",
    ratingBand: "0 → 900 · Newbie",
    subtitle: "Set up fast I/O, understand constraints, and solve Div. 4 / Div. 3 A & B cleanly.",
    topicIds: ["setup-fast-io", "time-complexity", "arrays-prefix-sums"],
  },
  {
    id: 2,
    badge: "STAGE 2",
    title: "Core Thinking Patterns",
    ratingBand: "900 → 1200 · Pupil",
    subtitle: "Master greedy observations, two pointers, and essential number theory.",
    topicIds: ["sorting-greedy", "two-pointers", "number-theory-basics"],
  },
  {
    id: 3,
    badge: "STAGE 3",
    title: "Problem-Solving Toolkit",
    ratingBand: "1200 → 1400 · Specialist",
    subtitle: "Unlock binary search on answer, bitwise tricks, and clean recursive thinking.",
    topicIds: ["binary-search", "bitmasks-xor", "recursion-backtracking"],
  },
  {
    id: 4,
    badge: "STAGE 4",
    title: "Graphs, Trees & Dynamic Programming",
    ratingBand: "1400 → 1600 · Expert",
    subtitle: "The core algorithmic pillars behind Div. 2 C/D and ICPC regionals.",
    topicIds: ["graphs-bfs-dfs", "shortest-paths", "trees-dfs", "dynamic-programming"],
  },
  {
    id: 5,
    badge: "STAGE 5",
    title: "Advanced Data Structures",
    ratingBand: "1600 → 1900 · Candidate Master",
    subtitle: "Handle dynamic connectivity and range queries under tight time limits.",
    topicIds: ["dsu-segment-trees"],
  },
];

export const CP_ROADMAP_TOPICS: RoadmapTopicNode[] = [
  {
    id: "setup-fast-io",
    stageId: 1,
    title: "Language Setup, STL & Fast I/O",
    shortTitle: "STL & Fast I/O",
    ratingRange: "800",
    estimatedTime: "2–3 days",
    cfTagKey: "implementation",
    summary:
      "Learn C++ STL containers (vector, pair, set, map, priority_queue) or Python fast input so implementation never slows you down during live rounds.",
    keyConcepts: [
      "ios::sync_with_stdio(false); cin.tie(nullptr); and '\\n' vs endl",
      "vector, pair, tuple, string, and range-based loops",
      "set, unordered_map, map, stack, queue, priority_queue",
      "64-bit integers (long long) to avoid silent overflow",
    ],
    videos: [
      {
        title: "C++ STL in One Shot for Competitive Programming",
        creator: "Striver (take U forward)",
        durationOrType: "YouTube · 1h 15m",
        url: "https://www.youtube.com/results?search_query=striver+c%2B%2B+stl+one+shot+competitive+programming",
        kind: "video",
      },
      {
        title: "Complete C++ STL Playlist for Beginners",
        creator: "Luv (CP Playlist)",
        durationOrType: "YouTube · Playlist",
        url: "https://www.youtube.com/results?search_query=luv+c%2B%2B+stl+competitive+programming+playlist",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "USACO Guide — General: Fast I/O & Data Structures",
        creator: "USACO Guide",
        durationOrType: "Interactive Guide",
        url: "https://usaco.guide/general/fast-io",
        kind: "doc",
      },
      {
        title: "CP Handbook (Chapter 1 & 4 — C++ & Data Structures)",
        creator: "Antti Laaksonen",
        durationOrType: "Free Book PDF",
        url: "https://cses.fi/book/book.pdf",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "4A", name: "Watermelon", rating: 800 },
      { problemId: "71A", name: "Way Too Long Words", rating: 800 },
      { problemId: "231A", name: "Team", rating: 800 },
    ],
    coachPrompt:
      "I am a beginner starting Codeforces. Teach me essential C++20 STL & Fast I/O tips and give me 2 easy 800-rated implementation warmup problems.",
  },
  {
    id: "time-complexity",
    stageId: 1,
    title: "Time Complexity & Reading Constraints",
    shortTitle: "Time Complexity",
    ratingRange: "800–900",
    estimatedTime: "1–2 days",
    cfTagKey: "math",
    summary:
      "Before writing a single line of code, the constraints (N ≤ 10⁵ vs N ≤ 1000) immediately tell you what algorithm is expected and prevent TLEs.",
    keyConcepts: [
      "~10⁸ simple operations per second rule of thumb",
      "Mapping N ≤ 20 → O(2ⁿ), N ≤ 2000 → O(N²), N ≤ 2×10⁵ → O(N log N)",
      "Multi-testcase constraint traps (sum of N over all test cases)",
      "Space complexity & memory limit estimation (256 MB)",
    ],
    videos: [
      {
        title: "Time & Space Complexity Analysis for CP",
        creator: "Luv (CP Playlist)",
        durationOrType: "YouTube · 22m",
        url: "https://www.youtube.com/results?search_query=luv+time+complexity+analysis+competitive+programming",
        kind: "video",
      },
      {
        title: "How to Read Constraints to Guess the Algorithm",
        creator: "Errichto",
        durationOrType: "YouTube · 14m",
        url: "https://www.youtube.com/results?search_query=errichto+time+complexity+constraints+codeforces",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "USACO Guide — Time Complexity (Bronze)",
        creator: "USACO Guide",
        durationOrType: "Guide + Practice",
        url: "https://usaco.guide/bronze/time-comp",
        kind: "doc",
      },
      {
        title: "Big-O Cheat Sheet & Operations per Second",
        creator: "CP-Algorithms",
        durationOrType: "Reference",
        url: "https://cp-algorithms.com/",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "158A", name: "Next Round", rating: 800 },
      { problemId: "282A", name: "Bit++", rating: 800 },
    ],
    coachPrompt:
      "Explain how to read Codeforces constraints to avoid TLE and give me 2 beginner problems to practice O(N) vs O(N^2) thinking.",
  },
  {
    id: "arrays-prefix-sums",
    stageId: 1,
    title: "Arrays, Strings & Prefix Sums",
    shortTitle: "Prefix Sums",
    ratingRange: "800–1000",
    estimatedTime: "3–4 days",
    cfTagKey: "implementation",
    summary:
      "Precomputing cumulative sums lets you answer subarray sum queries in O(1) instead of O(N) — one of the highest-frequency tricks in Div. 3/4.",
    keyConcepts: [
      "1D prefix sums: sum(l..r) = pref[r] - pref[l - 1]",
      "Difference arrays for O(1) offline range updates",
      "Frequency arrays & hashing character counts",
      "2D prefix sums for submatrix queries",
    ],
    videos: [
      {
        title: "Pre-Computation Using Prefix Sum (1D & 2D)",
        creator: "Luv (CP Playlist)",
        durationOrType: "YouTube · 25m",
        url: "https://www.youtube.com/results?search_query=luv+prefix+sum+1d+2d+competitive+programming",
        kind: "video",
      },
      {
        title: "Prefix Sums & Difference Arrays Visualized",
        creator: "TLE Eliminators",
        durationOrType: "YouTube · 30m",
        url: "https://www.youtube.com/results?search_query=tle+eliminators+prefix+sum+difference+array+codeforces",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "USACO Guide — Introduction to Prefix Sums",
        creator: "USACO Guide",
        durationOrType: "Silver Guide",
        url: "https://usaco.guide/silver/prefix-sums",
        kind: "doc",
      },
      {
        title: "Codeforces EDU — Prefix Sums & Difference Arrays",
        creator: "Codeforces EDU",
        durationOrType: "Official Course",
        url: "https://codeforces.com/edu/courses",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "433B", name: "Kuriyama Mirai's Stones", rating: 1200 },
      { problemId: "1985C", name: "Good Prefixes", rating: 1000 },
    ],
    coachPrompt:
      "Teach me Prefix Sums and Difference Arrays for Codeforces beginners and give me 2 practice problems around 900-1000 rating.",
  },
  {
    id: "sorting-greedy",
    stageId: 2,
    title: "Sorting & Greedy Intuition",
    shortTitle: "Sorting & Greedy",
    ratingRange: "900–1200",
    estimatedTime: "5–6 days",
    cfTagKey: "greedy",
    summary:
      "Over half of all Div. 2 A/B and Div. 3 B/C problems rely on sorting the input and making a provably safe local choice.",
    keyConcepts: [
      "Custom comparators in std::sort & sorting pairs",
      "Interval scheduling (sort by earliest end time)",
      "Exchange arguments: proving why swapping two choices can't hurt",
      "Testing greedy hypotheses on tiny adversarial counter-examples",
    ],
    videos: [
      {
        title: "How to Think About Greedy Problems on Codeforces",
        creator: "Colin Galen",
        durationOrType: "YouTube · 28m",
        url: "https://www.youtube.com/results?search_query=colin+galen+greedy+algorithms+codeforces",
        kind: "video",
      },
      {
        title: "Greedy Algorithms for Beginners — Patterns & Proofs",
        creator: "TLE Eliminators",
        durationOrType: "YouTube · 35m",
        url: "https://www.youtube.com/results?search_query=tle+eliminators+greedy+codeforces+beginner",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "USACO Guide — Greedy Algorithms with Sorting",
        creator: "USACO Guide",
        durationOrType: "Silver Guide",
        url: "https://usaco.guide/silver/greedy-sorting",
        kind: "doc",
      },
      {
        title: "Codeforces Blog — How to Prove Greedy Algorithms",
        creator: "Codeforces Community",
        durationOrType: "Article",
        url: "https://www.google.com/search?q=site:codeforces.com/blog+how+to+prove+greedy+algorithms",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "230A", name: "Dragons", rating: 1000 },
      { problemId: "1992B", name: "Angry Monk", rating: 1000 },
      { problemId: "1921D", name: "Very Different Array", rating: 1100 },
    ],
    coachPrompt:
      "Greedy feels hard for me. Teach me how to spot sorting & greedy patterns for 900-1100 rating and give me 3 graded practice problems.",
  },
  {
    id: "two-pointers",
    stageId: 2,
    title: "Two Pointers & Sliding Window",
    shortTitle: "Two Pointers",
    ratingRange: "1000–1200",
    estimatedTime: "3–4 days",
    cfTagKey: "two pointers",
    summary:
      "Turn O(N²) nested subarray loops into clean O(N) linear scans by maintaining a monotonic left and right pointer.",
    keyConcepts: [
      "Variable-size sliding window (expand right, shrink left)",
      "Opposite-end pointers on sorted arrays (2-Sum / pairing)",
      "Counting good subarrays with at-most-K tricks",
      "Recognizing when monotonicity breaks (negative numbers)",
    ],
    videos: [
      {
        title: "Two Pointers & Sliding Window Complete Guide",
        creator: "Striver (take U forward)",
        durationOrType: "YouTube · Playlist",
        url: "https://www.youtube.com/results?search_query=striver+sliding+window+two+pointers+playlist",
        kind: "video",
      },
      {
        title: "Codeforces EDU Two Pointers Walkthrough",
        creator: "CP Community",
        durationOrType: "YouTube · 30m",
        url: "https://www.youtube.com/results?search_query=codeforces+edu+two+pointers+method+tutorial",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "Codeforces EDU — Two Pointers Method (Official)",
        creator: "Codeforces EDU",
        durationOrType: "Video + Practice Set",
        url: "https://codeforces.com/edu/course/2/lesson/9",
        kind: "doc",
      },
      {
        title: "USACO Guide — Two Pointers",
        creator: "USACO Guide",
        durationOrType: "Silver Guide",
        url: "https://usaco.guide/silver/two-pointers",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "381A", name: "Sereja and Dima", rating: 800 },
      { problemId: "279B", name: "Books", rating: 1400 },
      { problemId: "1955C", name: "Inhabitant of the Deep Sea", rating: 1300 },
    ],
    coachPrompt:
      "Teach me Two Pointers and Sliding Window with clear invariants and give me 2 problems matched to my rating.",
  },
  {
    id: "number-theory-basics",
    stageId: 2,
    title: "Math & Number Theory Essentials",
    shortTitle: "Number Theory",
    ratingRange: "1000–1300",
    estimatedTime: "4–5 days",
    cfTagKey: "number theory",
    summary:
      "Divisibility, primes, GCD, and modular arithmetic appear in almost every Codeforces contest from Div. 4 to Div. 1.",
    keyConcepts: [
      "Euclidean GCD & LCM (std::gcd, avoiding overflow in a / gcd * b)",
      "Prime factorization in O(√N) & Sieve of Eratosthenes in O(N log log N)",
      "Modular arithmetic rules (+, -, *) and negative mod handling",
      "Binary Exponentiation (a^b mod M in O(log b))",
    ],
    videos: [
      {
        title: "Number Theory for Competitive Programming (Full Playlist)",
        creator: "Luv (CP Playlist)",
        durationOrType: "YouTube · Playlist",
        url: "https://www.youtube.com/results?search_query=luv+number+theory+competitive+programming+playlist",
        kind: "video",
      },
      {
        title: "Number Theory Stream — Primes, Sieve & Modular Math",
        creator: "Colin Galen",
        durationOrType: "YouTube · 1h",
        url: "https://www.youtube.com/results?search_query=colin+galen+number+theory+codeforces",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "CP-Algorithms — Binary Exponentiation & Sieve",
        creator: "CP-Algorithms",
        durationOrType: "Reference Docs",
        url: "https://cp-algorithms.com/algebra/binary-exp.html",
        kind: "doc",
      },
      {
        title: "USACO Guide — Divisibility & Modular Arithmetic",
        creator: "USACO Guide",
        durationOrType: "Gold Guide",
        url: "https://usaco.guide/gold/divisibility",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "1370A", name: "Maximum GCD", rating: 800 },
      { problemId: "230B", name: "T-primes", rating: 1300 },
      { problemId: "1931D", name: "Divisible Pairs", rating: 1300 },
    ],
    coachPrompt:
      "Teach me Number Theory basics (GCD, Sieve, Modular Arithmetic) for Codeforces and give me 2 practice problems.",
  },
  {
    id: "binary-search",
    stageId: 3,
    title: "Binary Search & Binary Search on Answer",
    shortTitle: "Binary Search",
    ratingRange: "1100–1400",
    estimatedTime: "4–5 days",
    cfTagKey: "binary search",
    summary:
      "One of the single highest-leverage techniques in CP: whenever a problem asks to 'minimize the maximum' or 'maximize the minimum', think Binary Search on Answer.",
    keyConcepts: [
      "Monotonic predicate function check(mid) -> true/false",
      "Invariant-based binary search (lo / hi with zero infinite loops)",
      "STL lower_bound & upper_bound on sorted vectors",
      "Real-number binary search (fixed 60–100 iterations)",
    ],
    videos: [
      {
        title: "Binary Search Tutorial — Never Write an Infinite Loop Again",
        creator: "Errichto",
        durationOrType: "YouTube · 24m",
        url: "https://www.youtube.com/results?search_query=errichto+binary+search+tutorial+codeforces",
        kind: "video",
      },
      {
        title: "Binary Search on Answer — Complete Pattern Breakdown",
        creator: "Striver / TLE Eliminators",
        durationOrType: "YouTube · 35m",
        url: "https://www.youtube.com/results?search_query=binary+search+on+answer+codeforces+tutorial",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "Codeforces EDU — Binary Search (Best Free Course)",
        creator: "Codeforces EDU",
        durationOrType: "Official Course + Problems",
        url: "https://codeforces.com/edu/course/2/lesson/6",
        kind: "doc",
      },
      {
        title: "USACO Guide — Binary Search on a Monotonic Function",
        creator: "USACO Guide",
        durationOrType: "Silver Guide",
        url: "https://usaco.guide/silver/binary-search",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "706B", name: "Interesting drink", rating: 1100 },
      { problemId: "1907D", name: "Jumping Through Segments", rating: 1400 },
      { problemId: "1873F", name: "Money Trees", rating: 1300 },
    ],
    coachPrompt:
      "Teach me Binary Search on Answer with a clean bug-free template and give me 2 Codeforces problems to master it.",
  },
  {
    id: "bitmasks-xor",
    stageId: 3,
    title: "Bitmasks & Bitwise Manipulation",
    shortTitle: "Bitmasks & XOR",
    ratingRange: "1200–1400",
    estimatedTime: "3–4 days",
    cfTagKey: "bitmasks",
    summary:
      "Process numbers bit-by-bit independently! XOR invariants and bitmask subset loops show up constantly in Div. 2 B/C.",
    keyConcepts: [
      "AND, OR, XOR properties (a ^ a = 0, a ^ 0 = a, independent bits)",
      "Checking, setting, clearing, and toggling the k-th bit (1LL << k)",
      "Iterating all 2ⁿ subsets with a bitmask loop",
      "Prefix XOR arrays & built-in __builtin_popcountll",
    ],
    videos: [
      {
        title: "Bitwise Operations & Bitmasks for Competitive Programming",
        creator: "Errichto",
        durationOrType: "YouTube · 26m",
        url: "https://www.youtube.com/results?search_query=errichto+bitwise+operations+bitmasks+competitive+programming",
        kind: "video",
      },
      {
        title: "Bit Manipulation Tricks for Codeforces",
        creator: "Luv (CP Playlist)",
        durationOrType: "YouTube · 30m",
        url: "https://www.youtube.com/results?search_query=luv+bit+manipulation+competitive+programming",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "CP-Algorithms — Bit Manipulation",
        creator: "CP-Algorithms",
        durationOrType: "Reference Docs",
        url: "https://cp-algorithms.com/algebra/bit-manipulation.html",
        kind: "doc",
      },
      {
        title: "USACO Guide — Introduction to Bitwise Operators",
        creator: "USACO Guide",
        durationOrType: "Guide",
        url: "https://usaco.guide/silver/intro-bitwise",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "1988C", name: "Increasing Sequence with Fixed OR", rating: 1300 },
      { problemId: "1973B", name: "Cat, Fox and the Lonely Array", rating: 1300 },
    ],
    coachPrompt:
      "Explain Bitmasks and XOR tricks for Codeforces Div. 2 and give me 2 problems to practice bit-by-bit thinking.",
  },
  {
    id: "recursion-backtracking",
    stageId: 3,
    title: "Recursion & Complete Search",
    shortTitle: "Recursion",
    ratingRange: "1100–1300",
    estimatedTime: "3–4 days",
    cfTagKey: "brute force",
    summary:
      "Clean recursive thinking is the direct bridge to DFS on trees, graphs, and Dynamic Programming.",
    keyConcepts: [
      "Base case, recursive state, and recurrence relation",
      "Generating subsets & permutations (std::next_permutation)",
      "Backtracking with pruning to cut invalid branches early",
      "Understanding recursion call stack depth",
    ],
    videos: [
      {
        title: "Recursion & Backtracking Full Playlist",
        creator: "Striver (take U forward)",
        durationOrType: "YouTube · Playlist",
        url: "https://www.youtube.com/results?search_query=striver+recursion+backtracking+playlist",
        kind: "video",
      },
      {
        title: "Generate Subsets & Backtracking in C++",
        creator: "Luv (CP Playlist)",
        durationOrType: "YouTube · 24m",
        url: "https://www.youtube.com/results?search_query=luv+recursion+backtracking+subsets+c%2B%2B",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "USACO Guide — Complete Search with Recursion",
        creator: "USACO Guide",
        durationOrType: "Bronze Guide",
        url: "https://usaco.guide/bronze/complete-rec",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "1985E", name: "Secret Box", rating: 1300 },
      { problemId: "1914D", name: "Three Activities", rating: 1200 },
    ],
    coachPrompt:
      "Help me get comfortable with recursion and complete search so I'm ready for DFS and DP, with 2 practice problems.",
  },
  {
    id: "graphs-bfs-dfs",
    stageId: 4,
    title: "Graphs: DFS, BFS & Connected Components",
    shortTitle: "Graphs (DFS/BFS)",
    ratingRange: "1300–1500",
    estimatedTime: "5–6 days",
    cfTagKey: "graphs",
    summary:
      "Represent networks, grids, and state transitions as graphs. Master DFS and BFS to solve connectivity, cycles, and unweighted shortest paths.",
    keyConcepts: [
      "Adjacency list representation (vector<vector<int>>)",
      "DFS for connected components, flood fill on grids, and cycle detection",
      "BFS for unweighted shortest path & level-order traversal",
      "Bipartite graph checking (2-coloring) & Topological Sort (Kahn's)",
    ],
    videos: [
      {
        title: "Graph Theory Algorithms Course (Full)",
        creator: "William Fiset",
        durationOrType: "YouTube · Course",
        url: "https://www.youtube.com/results?search_query=william+fiset+graph+theory+playlist",
        kind: "video",
      },
      {
        title: "Graphs Series for CP (DFS, BFS, Grids, Cycles)",
        creator: "Striver / Luv",
        durationOrType: "YouTube · Playlist",
        url: "https://www.youtube.com/results?search_query=striver+graph+series+dfs+bfs",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "USACO Guide — Depth First Search & Flood Fill",
        creator: "USACO Guide",
        durationOrType: "Silver Guide",
        url: "https://usaco.guide/silver/dfs",
        kind: "doc",
      },
      {
        title: "CP-Algorithms — Breadth-First & Depth-First Search",
        creator: "CP-Algorithms",
        durationOrType: "Reference Docs",
        url: "https://cp-algorithms.com/graph/breadth-first-search.html",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "1829F", name: "Forever Winter", rating: 1300 },
      { problemId: "1948C", name: "Arrow Path", rating: 1300 },
      { problemId: "1833E", name: "Round Dance", rating: 1600 },
    ],
    coachPrompt:
      "Teach me Graphs (DFS, BFS, connected components) for Codeforces and give me 2 problems around my rating.",
  },
  {
    id: "shortest-paths",
    stageId: 4,
    title: "Shortest Paths: Dijkstra & 0-1 BFS",
    shortTitle: "Shortest Paths",
    ratingRange: "1400–1600",
    estimatedTime: "3–4 days",
    cfTagKey: "graphs",
    summary:
      "When edges have weights, priority-queue Dijkstra and 0-1 BFS find minimum-cost paths in O((V + E) log V).",
    keyConcepts: [
      "Min-heap Dijkstra with stale-distance skipping",
      "Path reconstruction using parent[] array",
      "0-1 BFS using std::deque when edge weights are only 0 or 1",
      "Multi-source BFS / Dijkstra & state-space graphs",
    ],
    videos: [
      {
        title: "Dijkstra's Algorithm & Shortest Paths Explained",
        creator: "William Fiset",
        durationOrType: "YouTube · 20m",
        url: "https://www.youtube.com/results?search_query=william+fiset+dijkstra+shortest+path+algorithm",
        kind: "video",
      },
      {
        title: "0-1 BFS & Multi-Source BFS for Codeforces",
        creator: "Luv (CP Playlist)",
        durationOrType: "YouTube · 25m",
        url: "https://www.youtube.com/results?search_query=luv+0-1+bfs+multi+source+bfs+codeforces",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "CP-Algorithms — Dijkstra on Sparse Graphs",
        creator: "CP-Algorithms",
        durationOrType: "Reference Docs",
        url: "https://cp-algorithms.com/graph/dijkstra_sparse.html",
        kind: "doc",
      },
      {
        title: "USACO Guide — Shortest Paths with Non-Negative Weights",
        creator: "USACO Guide",
        durationOrType: "Gold Guide",
        url: "https://usaco.guide/gold/shortest-paths",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "20C", name: "Dijkstra?", rating: 1900 },
      { problemId: "1915G", name: "Bicycles", rating: 1800 },
    ],
    coachPrompt:
      "Teach me Dijkstra and 0-1 BFS with a clean C++20 implementation and give me 2 shortest path problems.",
  },
  {
    id: "trees-dfs",
    stageId: 4,
    title: "Trees, Subtree DFS & Tree DP",
    shortTitle: "Trees",
    ratingRange: "1300–1600",
    estimatedTime: "4–5 days",
    cfTagKey: "trees",
    summary:
      "Trees have N nodes, N-1 edges, and no cycles — making DFS cleanly compute subtree sizes, depths, diameters, and bottom-up DP.",
    keyConcepts: [
      "Rooting a tree with dfs(u, parent) — no visited array needed",
      "Computing subtree sizes, depths, and leaf counts",
      "Tree diameter using two BFS/DFS passes",
      "Intro to Tree DP & Euler Tour flattening",
    ],
    videos: [
      {
        title: "Trees for Competitive Programming — Complete Stream",
        creator: "Colin Galen",
        durationOrType: "YouTube · 1h",
        url: "https://www.youtube.com/results?search_query=colin+galen+trees+competitive+programming",
        kind: "video",
      },
      {
        title: "DFS on Trees, Subtree Sum & Diameter",
        creator: "Luv (CP Playlist)",
        durationOrType: "YouTube · 30m",
        url: "https://www.youtube.com/results?search_query=luv+tree+dfs+subtree+diameter+codeforces",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "USACO Guide — Introduction to Tree Algorithms",
        creator: "USACO Guide",
        durationOrType: "Silver Guide",
        url: "https://usaco.guide/silver/intro-tree",
        kind: "doc",
      },
      {
        title: "USACO Guide — Dynamic Programming on Trees",
        creator: "USACO Guide",
        durationOrType: "Gold Guide",
        url: "https://usaco.guide/gold/dp-trees",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "1843D", name: "Apple Tree", rating: 1200 },
      { problemId: "1997D", name: "Maximize the Root", rating: 1500 },
    ],
    coachPrompt:
      "Teach me Tree DFS and Subtree DP patterns and give me 2 Codeforces tree problems to practice.",
  },
  {
    id: "dynamic-programming",
    stageId: 4,
    title: "Dynamic Programming (1D, 2D & Knapsack)",
    shortTitle: "Dynamic Programming",
    ratingRange: "1300–1600",
    estimatedTime: "7–10 days",
    cfTagKey: "dp",
    summary:
      "Break overlapping subproblems into crisp states and transitions. Start with the AtCoder Educational DP Contest and classic CF 1200–1500 DP.",
    keyConcepts: [
      "State definition: what minimum info from the past do I need?",
      "Top-down memoization vs bottom-up iterative tables",
      "Classic patterns: 1D linear DP, Grid paths, 0/1 Knapsack, LIS",
      "Space optimization (rolling array) & transition ordering",
    ],
    videos: [
      {
        title: "Dynamic Programming Lecture #1 — Intuition & Patterns",
        creator: "Errichto",
        durationOrType: "YouTube · 45m",
        url: "https://www.youtube.com/results?search_query=errichto+dynamic+programming+lecture+1",
        kind: "video",
      },
      {
        title: "Dynamic Programming Stream for Codeforces",
        creator: "Colin Galen",
        durationOrType: "YouTube · 1h 20m",
        url: "https://www.youtube.com/results?search_query=colin+galen+dynamic+programming+stream",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "USACO Guide — Introduction to DP",
        creator: "USACO Guide",
        durationOrType: "Gold Guide",
        url: "https://usaco.guide/gold/intro-dp",
        kind: "doc",
      },
      {
        title: "AtCoder Educational DP Contest (26 Classic Problems)",
        creator: "AtCoder",
        durationOrType: "Essential Problemset",
        url: "https://atcoder.jp/contests/dp/tasks",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "1992D", name: "Test of Love", rating: 1200 },
      { problemId: "1987C", name: "Basil's Garden", rating: 1200 },
      { problemId: "1986D", name: "Mathematical Problem", rating: 1400 },
    ],
    coachPrompt:
      "Dynamic Programming feels intimidating. Explain how to design DP states step by step and give me 2 starter DP problems for my rating.",
  },
  {
    id: "dsu-segment-trees",
    stageId: 5,
    title: "DSU & Segment Trees",
    shortTitle: "DSU & SegTree",
    ratingRange: "1600–1900",
    estimatedTime: "6–8 days",
    cfTagKey: "data structures",
    summary:
      "Merge components in nearly O(1) with Disjoint Set Union (DSU), and answer dynamic range queries & updates in O(log N) with Segment Trees.",
    keyConcepts: [
      "DSU with Path Compression + Union by Size/Rank",
      "Kruskal's Minimum Spanning Tree (MST) using DSU",
      "Point-update, range-query Segment Tree (build, update, query)",
      "Lazy Propagation for range updates",
    ],
    videos: [
      {
        title: "Segment Trees & DSU — Codeforces EDU Explained",
        creator: "TLE Eliminators / Striver",
        durationOrType: "YouTube · Playlist",
        url: "https://www.youtube.com/results?search_query=segment+tree+dsu+competitive+programming+codeforces",
        kind: "video",
      },
    ],
    docs: [
      {
        title: "Codeforces EDU — Segment Tree & DSU Courses",
        creator: "Codeforces EDU",
        durationOrType: "Official Interactive Course",
        url: "https://codeforces.com/edu/courses",
        kind: "doc",
      },
      {
        title: "CP-Algorithms — Disjoint Set Union & Segment Tree",
        creator: "CP-Algorithms",
        durationOrType: "Reference Docs",
        url: "https://cp-algorithms.com/data_structures/segment_tree.html",
        kind: "doc",
      },
    ],
    starterProblems: [
      { problemId: "1927D", name: "Find the Different Ones!", rating: 1300 },
      { problemId: "339D", name: "Xenia and Bit Operations", rating: 1700 },
    ],
    coachPrompt:
      "Teach me Disjoint Set Union (DSU) and basic Segment Trees for breaking into Expert/CM and give me 2 practice problems.",
  },
];

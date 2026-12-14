import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { getCFProblemset } from "@/lib/cf/engine";
import {
  getAuthenticatedUserHandle,
  isRequestAdminAuthorized,
} from "@/lib/supabase/server";
import {
  getStoredStatement,
  parsePastedCFStatement,
  ProblemStatementPayload,
  saveStoredStatement,
} from "@/lib/cf/statements";

export type { ProblemStatementPayload };

// Instant 0ms curated statements for classic beginner & roadmap problems
const CURATED_STATEMENTS: Record<string, Omit<ProblemStatementPayload, "source">> = {
  "4A": {
    problemId: "4A",
    name: "Watermelon",
    timeLimit: "1 second",
    memoryLimit: "64 megabytes",
    statement: [
      "One hot summer day Pete and his friend Billy decided to buy a watermelon. They chose the biggest and the ripest one, in their opinion. After that the watermelon was weighed, and the scales showed w kilos.",
      "Pete and Billy are great fans of even numbers, that's why they want to divide the watermelon in such a way that each of the two parts weighs an even number of kilos, at the same time it is not obligatory that the parts are equal.",
      "Find out whether they can divide the watermelon in the way they want. For sure, each of them should get a part of positive weight.",
    ],
    inputSpec: "The first (and the only) input line contains integer number w (1 ≤ w ≤ 100) — the weight of the watermelon bought by the boys.",
    outputSpec: "Print YES, if the boys can divide the watermelon into two parts, each of them weighing an even number of kilos; and NO in the opposite case.",
    samples: [
      {
        input: "8",
        output: "YES",
        note: "For example, the boys can divide the watermelon into two parts of 2 and 6 kilos respectively (or 4 and 4 kilos).",
      },
    ],
  },
  "71A": {
    problemId: "71A",
    name: "Way Too Long Words",
    timeLimit: "1 second",
    memoryLimit: "256 megabytes",
    statement: [
      "Sometimes some words like \"localization\" or \"internationalization\" are so long that writing them many times in one text is quite tiresome.",
      "Let's consider a word too long, if its length is strictly more than 10 characters. All too long words should be replaced with a special abbreviation: write the first and the last letter of a word and between them write the number of letters between the first and the last letters.",
      "Thus, \"localization\" becomes \"l10n\", and \"internationalization\" becomes \"i18n\". Words that are not too long should remain unchanged.",
    ],
    inputSpec: "The first line contains an integer n (1 ≤ n ≤ 100). Each of the following n lines contains one lowercase Latin word of length 1 to 100.",
    outputSpec: "Print n lines. The i-th line should contain the result of replacing the i-th word from the input.",
    samples: [
      {
        input: "4\nword\nlocalization\ninternationalization\npneumonoultramicroscopicsilicovolcanoconiosis",
        output: "word\nl10n\ni18n\np43s",
      },
    ],
  },
  "231A": {
    problemId: "231A",
    name: "Team",
    timeLimit: "2 seconds",
    memoryLimit: "256 megabytes",
    statement: [
      "One day three best friends Petya, Vasya and Tonya decided to form a team and take part in programming contests. Participants are usually offered several problems during programming contests.",
      "Long before the start the friends decided that they will implement a problem if at least two of them are sure about the solution. Otherwise, the friends won't write the problem's solution.",
      "Help the friends find the number of problems for which they will write a solution.",
    ],
    inputSpec: "The first input line contains a single integer n (1 ≤ n ≤ 1000) — the number of problems. Then n lines follow, each containing three integers (0 or 1), indicating whether Petya, Vasya, and Tonya are sure about the solution.",
    outputSpec: "Print a single integer — the number of problems the friends will implement on the contest.",
    samples: [
      {
        input: "3\n1 1 0\n1 1 1\n1 0 0",
        output: "2",
      },
    ],
  },
  "158A": {
    problemId: "158A",
    name: "Next Round",
    timeLimit: "3 seconds",
    memoryLimit: "256 megabytes",
    statement: [
      "\"Contestant who earns a score equal to or greater than the k-th place finisher's score will advance to the next round, as long as the contestant earns a positive score...\"",
      "A total of n participants took part in the contest (n ≥ k), and you already know their scores given in non-increasing order. Calculate how many participants will advance to the next round.",
    ],
    inputSpec: "The first line contains two integers n and k (1 ≤ k ≤ n ≤ 50). The second line contains n space-separated integers a₁, a₂, ..., aₙ (0 ≤ aᵢ ≤ 100), sorted in non-increasing order.",
    outputSpec: "Output the number of participants who advance to the next round.",
    samples: [
      {
        input: "8 5\n10 9 8 7 7 7 5 5",
        output: "6",
        note: "The 5th place participant earned 7 points. Six participants scored ≥ 7 and > 0.",
      },
    ],
  },
  "282A": {
    problemId: "282A",
    name: "Bit++",
    timeLimit: "1 second",
    memoryLimit: "256 megabytes",
    statement: [
      "The Bit++ programming language has exactly one variable called x, initially equal to 0, and two operations: ++ increases x by 1, and -- decreases x by 1.",
      "You are given a program of n statements, each containing either ++ or -- along with variable X. Execute the program and output the final value of x.",
    ],
    inputSpec: "The first line contains integer n (1 ≤ n ≤ 150). Next n lines each contain one statement: ++X, X++, --X, or X--.",
    outputSpec: "Print a single integer — the final value of x.",
    samples: [
      {
        input: "2\nX++\n--X",
        output: "0",
      },
    ],
  },
  "230A": {
    problemId: "230A",
    name: "Dragons",
    timeLimit: "2 seconds",
    memoryLimit: "256 megabytes",
    statement: [
      "Kirito is stuck on a level of an MMORPG with n dragons. Kirito starts with strength s. If Kirito's current strength is strictly greater than the i-th dragon's strength xᵢ, he defeats it and gains a bonus strength yᵢ; otherwise he loses the duel.",
      "Kirito can fight the dragons in any order. Determine whether he can defeat all n dragons.",
    ],
    inputSpec: "First line: two integers s and n (1 ≤ s ≤ 10⁴, 1 ≤ n ≤ 10³). Next n lines: two integers xᵢ and yᵢ (1 ≤ xᵢ ≤ 10⁴, 0 ≤ yᵢ ≤ 10⁴) — the i-th dragon's strength and bonus.",
    outputSpec: "Print YES if Kirito can defeat all dragons, otherwise print NO.",
    samples: [
      {
        input: "2 2\n1 99\n100 0",
        output: "YES",
      },
      {
        input: "10 1\n100 100",
        output: "NO",
      },
    ],
  },
  "1992B": {
    problemId: "1992B",
    name: "Angry Monk",
    timeLimit: "2 seconds",
    memoryLimit: "256 megabytes",
    statement: [
      "To celebrate his recovery, k1o0n baked a casserole of length n, which was cut into k pieces of lengths a₁, a₂, ..., aₖ (whose sum is n).",
      "In one operation, you may either: (1) pick a piece of length aᵢ ≥ 2 and split it into two pieces of lengths aᵢ - 1 and 1; or (2) pick a piece of length 1 and any other piece of length aⱼ, and merge them into a single piece of length aⱼ + 1.",
      "Find the minimum number of operations required to merge all pieces back into a single piece of length n.",
    ],
    inputSpec: "First line: t (1 ≤ t ≤ 10⁴). For each test case: n and k (2 ≤ n ≤ 10⁹, 2 ≤ k ≤ 10⁵), followed by k integers a₁..aₖ summing to n. Sum of k across all tests ≤ 2×10⁵.",
    outputSpec: "For each test case, output a single integer — the minimum number of operations.",
    samples: [
      {
        input: "4\n5 5\n1 1 1 1 1\n5 3\n3 1 1\n5 2\n3 2\n11 4\n3 2 1 5",
        output: "4\n2\n3\n9",
      },
    ],
  },
  "381A": {
    problemId: "381A",
    name: "Sereja and Dima",
    timeLimit: "1 second",
    memoryLimit: "256 megabytes",
    statement: [
      "Sereja and Dima play a game with n cards placed in a row, each having a distinct positive integer. They take turns, with Sereja moving first.",
      "On each turn, a player chooses either the leftmost or rightmost remaining card, always picking the one with the larger value, and adds it to their score.",
      "Determine the final scores of Sereja and Dima after all cards are taken.",
    ],
    inputSpec: "First line: integer n (1 ≤ n ≤ 1000). Second line: n distinct integers (1 to 1000) representing the cards from left to right.",
    outputSpec: "Print two integers — Sereja's final score and Dima's final score.",
    samples: [
      {
        input: "4\n4 1 2 10",
        output: "12 5",
      },
    ],
  },
  "1370A": {
    problemId: "1370A",
    name: "Maximum GCD",
    timeLimit: "1 second",
    memoryLimit: "256 megabytes",
    statement: [
      "Given an integer n, consider all pairs of distinct integers (a, b) such that 1 ≤ a < b ≤ n.",
      "Find the maximum possible value of gcd(a, b) among all such pairs.",
    ],
    inputSpec: "First line: t (1 ≤ t ≤ 100). Each of the next t lines contains a single integer n (2 ≤ n ≤ 10⁶).",
    outputSpec: "For each test case, print the maximum possible gcd(a, b).",
    samples: [
      {
        input: "2\n3\n5",
        output: "1\n2",
      },
    ],
  },
};

declare global {
  var __monodotStatementCache:
    | Map<string, ProblemStatementPayload>
    | undefined;
}

function getStatementCache() {
  if (!globalThis.__monodotStatementCache) {
    globalThis.__monodotStatementCache = new Map();
  }
  return globalThis.__monodotStatementCache;
}

function tryParseJson(raw: string): Partial<ProblemStatementPayload> | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    return JSON.parse(cleaned) as Partial<ProblemStatementPayload>;
  } catch {
    const s = raw.indexOf("{");
    const e = raw.lastIndexOf("}");
    if (s >= 0 && e > s) {
      try {
        return JSON.parse(raw.slice(s, e + 1)) as Partial<ProblemStatementPayload>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const problemId = searchParams.get("problemId")?.trim().toUpperCase() || "";
  const fallbackName = searchParams.get("name")?.trim() || "";

  if (!problemId) {
    return NextResponse.json({ error: "Missing problemId" }, { status: 400 });
  }

  // 1. Instant curated statement match
  if (CURATED_STATEMENTS[problemId]) {
    return NextResponse.json({
      ...CURATED_STATEMENTS[problemId],
      source: "curated",
    });
  }

  // 2. Shared Supabase cf_statements + in-memory cache (dataset or previously pasted)
  const stored = await getStoredStatement(problemId);
  if (stored) {
    return NextResponse.json(stored);
  }

  // 3. Look up real CF metadata (name, rating, tags)
  const m = problemId.match(/^(\d{1,5})([A-Z]\d?)$/);
  const contestId = m ? Number(m[1]) : 0;
  const index = m ? m[2] : "";
  const problemset = await getCFProblemset();
  const cfMeta = problemset.find(
    (p) => p.contestId === contestId && p.index.toUpperCase() === index
  );
  const resolvedName = cfMeta?.name || fallbackName || `Codeforces ${problemId}`;
  const tags = cfMeta?.tags ?? [];
  const rating = cfMeta?.rating;

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ unavailable: true, problemId, name: resolvedName });
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const candidateModels = [
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-2.5-flash",
    ];

    const prompt = `Provide a clear, accurate problem statement summary for Codeforces problem ${problemId} ("${resolvedName}"${rating ? `, rating ${rating}` : ""}${tags.length ? `, tags: ${tags.join(", ")}` : ""}).
If you are NOT confident about the exact statement of this specific recent Codeforces problem, return {"unknown": true}.
Otherwise return ONLY valid JSON:
{
  "timeLimit": "e.g. 2 seconds",
  "memoryLimit": "e.g. 256 megabytes",
  "statement": ["Paragraph 1 explaining the problem cleanly", "Paragraph 2 with rules/goal"],
  "inputSpec": "Exact input format and constraints",
  "outputSpec": "Exact output format",
  "samples": [
    { "input": "sample input with \\n", "output": "sample output with \\n", "note": "optional brief explanation" }
  ]
}`;

    for (const modelName of candidateModels) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 900,
            responseMimeType: "application/json",
          },
        });
        const result = await model.generateContent(prompt);
        const text = result.response.text()?.trim() || "";
        const parsed = tryParseJson(text) as
          | (Partial<ProblemStatementPayload> & { unknown?: boolean })
          | null;

        if (parsed?.unknown) {
          return NextResponse.json({
            unavailable: true,
            problemId,
            name: resolvedName,
          });
        }

        if (
          parsed &&
          Array.isArray(parsed.statement) &&
          parsed.statement.length > 0
        ) {
          const payload: ProblemStatementPayload = {
            problemId,
            name: resolvedName,
            timeLimit: parsed.timeLimit || "2 seconds",
            memoryLimit: parsed.memoryLimit || "256 megabytes",
            statement: parsed.statement.map(String),
            inputSpec: parsed.inputSpec || "",
            outputSpec: parsed.outputSpec || "",
            samples: Array.isArray(parsed.samples)
              ? parsed.samples.slice(0, 3)
              : [],
            source: "ai-summary",
          };

          await saveStoredStatement(payload);
          return NextResponse.json(payload);
        }
      } catch {
        // Try next candidate model
      }
    }

    return NextResponse.json({ unavailable: true, problemId, name: resolvedName });
  } catch {
    return NextResponse.json({ unavailable: true, problemId, name: resolvedName });
  }
}

export async function POST(req: NextRequest) {
  try {
    // Require signed user session or admin to prevent anonymous poisoning of shared statements
    const sessionHandle = getAuthenticatedUserHandle(req);
    const isAdmin = isRequestAdminAuthorized(req);
    if (!sessionHandle && !isAdmin) {
      return NextResponse.json(
        { error: "Please sign in with your Codeforces handle first." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      problemId?: string;
      name?: string;
      rawText?: string;
    };
    const problemId = (body.problemId || "").trim().toUpperCase();
    const rawText = (body.rawText || "").trim();

    if (!problemId || !/^\d{1,5}[A-Z]\d?$/.test(problemId)) {
      return NextResponse.json(
        { error: "Invalid Codeforces problem ID." },
        { status: 400 }
      );
    }

    if (rawText.length < 20 || rawText.length > 25000) {
      return NextResponse.json(
        {
          error:
            "Please paste the Codeforces problem text (20 to 25,000 characters).",
        },
        { status: 400 }
      );
    }

    // Protect existing curated/dataset statements from being overwritten by non-admins
    if (!isAdmin) {
      if (CURATED_STATEMENTS[problemId]) {
        return NextResponse.json({
          ...CURATED_STATEMENTS[problemId],
          source: "curated",
          persistedToDb: false,
        });
      }
      const existing = await getStoredStatement(problemId);
      if (existing && (existing.source === "dataset" || existing.source === "curated")) {
        return NextResponse.json({
          ...existing,
          persistedToDb: false,
        });
      }
    }

    const parsed = parsePastedCFStatement(
      problemId,
      (body.name || "").trim() || `Codeforces ${problemId}`,
      rawText
    );
    const { persistedToDb } = await saveStoredStatement(parsed);

    return NextResponse.json({
      ...parsed,
      persistedToDb,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not parse statement.",
      },
      { status: 500 }
    );
  }
}

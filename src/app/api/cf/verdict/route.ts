import { NextRequest, NextResponse } from "next/server";

interface RawSub {
  id: number;
  contestId?: number;
  creationTimeSeconds: number;
  problem?: { contestId?: number; index?: string; name?: string };
  verdict?: string;
  passedTestCount?: number;
  timeConsumedMillis?: number;
  memoryConsumedBytes?: number;
  programmingLanguage?: string;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const handle = searchParams.get("handle")?.trim();
  const problemId = searchParams.get("problemId")?.trim().toUpperCase();
  const after = Number(searchParams.get("after") || "0");

  if (!handle || !problemId) {
    return NextResponse.json(
      { error: "Missing handle or problemId." },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(
      `https://codeforces.com/api/user.status?handle=${encodeURIComponent(
        handle
      )}&from=1&count=8`,
      { cache: "no-store", signal: AbortSignal.timeout(5000) }
    );
    const json = await res.json();
    if (json.status !== "OK" || !Array.isArray(json.result)) {
      return NextResponse.json({ found: false, status: "waiting" });
    }

    const subs = json.result as RawSub[];
    const match = subs.find((s) => {
      const pid = `${s.problem?.contestId ?? s.contestId ?? 0}${
        s.problem?.index ?? ""
      }`.toUpperCase();
      if (pid !== problemId) return false;
      if (after > 0 && s.creationTimeSeconds < after - 10) return false;
      return true;
    });

    if (!match) {
      return NextResponse.json({ found: false, status: "waiting" });
    }

    const verdict = match.verdict || "TESTING";
    return NextResponse.json({
      found: true,
      submissionId: match.id,
      verdict,
      isTesting: verdict === "TESTING",
      isAccepted: verdict === "OK",
      passedTestCount: match.passedTestCount ?? 0,
      runtimeMs: match.timeConsumedMillis ?? 0,
      memoryKb: Math.round((match.memoryConsumedBytes ?? 0) / 1024),
      language: match.programmingLanguage ?? "",
      createdAt: match.creationTimeSeconds,
      submissionUrl: `https://codeforces.com/contest/${
        match.contestId ?? match.problem?.contestId ?? 0
      }/submission/${match.id}`,
    });
  } catch {
    return NextResponse.json({ found: false, status: "error" });
  }
}

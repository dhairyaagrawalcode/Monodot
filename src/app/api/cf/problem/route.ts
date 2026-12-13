import { NextRequest, NextResponse } from "next/server";
import { getCFProblemset } from "@/lib/cf/engine";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const problemId = searchParams.get("problemId")?.trim().toUpperCase();
  if (!problemId) {
    return NextResponse.json({ error: "Missing problemId" }, { status: 400 });
  }

  const m = problemId.match(/^(\d{3,5})([A-Z]\d?)$/);
  if (!m) {
    return NextResponse.json({ error: "Invalid problemId" }, { status: 400 });
  }

  const contestId = Number(m[1]);
  const index = m[2];
  const problemset = await getCFProblemset();
  const found = problemset.find(
    (p) => p.contestId === contestId && p.index.toUpperCase() === index
  );

  return NextResponse.json({
    problemId,
    contestId,
    index,
    name: found?.name ?? `Codeforces ${problemId}`,
    rating: found?.rating,
    tags: found?.tags ?? [],
    url: `https://codeforces.com/contest/${contestId}/problem/${index}`,
    submitUrl: `https://codeforces.com/contest/${contestId}/submit?problemIndex=${index}`,
  });
}

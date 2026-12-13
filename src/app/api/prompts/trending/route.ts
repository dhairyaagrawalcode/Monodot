import { NextRequest, NextResponse } from "next/server";
import { buildDynamicPromptChips } from "@/lib/prompts/trending";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rating = Number(searchParams.get("rating") || "1200");
  const targetRating = Number(searchParams.get("targetRating") || "1600");
  const targetRankLabel = searchParams.get("targetRankLabel") || "Expert";
  const weakTag = searchParams.get("weakTag") || undefined;
  const lastContestName = searchParams.get("lastContestName") || undefined;
  const missedProblemLabel = searchParams.get("missedProblemLabel") || undefined;

  const chips = buildDynamicPromptChips({
    rating: Number.isFinite(rating) ? rating : 1200,
    targetRating: Number.isFinite(targetRating) ? targetRating : 1600,
    targetRankLabel,
    weakTag,
    lastContestName,
    missedProblemLabel,
  });

  return NextResponse.json({ chips });
}

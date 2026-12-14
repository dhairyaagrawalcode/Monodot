import { getSupabaseAdmin } from "@/lib/supabase/server";

export interface ProblemStatementSample {
  input: string;
  output: string;
  note?: string;
}

export interface ProblemStatementPayload {
  problemId: string;
  name: string;
  timeLimit: string;
  memoryLimit: string;
  statement: string[];
  inputSpec: string;
  outputSpec: string;
  samples: ProblemStatementSample[];
  source: "curated" | "dataset" | "user-paste" | "ai-summary";
}

declare global {
  var __monodotStatementCache:
    | Map<string, ProblemStatementPayload>
    | undefined;
}

export function getStatementMemoryCache(): Map<string, ProblemStatementPayload> {
  if (!globalThis.__monodotStatementCache) {
    globalThis.__monodotStatementCache = new Map();
  }
  return globalThis.__monodotStatementCache;
}

export async function getStoredStatement(
  problemId: string
): Promise<ProblemStatementPayload | null> {
  const key = problemId.trim().toUpperCase();
  if (!key) return null;

  const memCache = getStatementMemoryCache();
  const memHit = memCache.get(key);
  if (memHit) return memHit;

  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from("cf_statements")
      .select(
        "problem_id, name, time_limit, memory_limit, statement, input_spec, output_spec, samples, source"
      )
      .eq("problem_id", key)
      .maybeSingle();

    if (error || !data) return null;

    const payload: ProblemStatementPayload = {
      problemId: String(data.problem_id).toUpperCase(),
      name: String(data.name || `Codeforces ${key}`),
      timeLimit: String(data.time_limit || "2 seconds"),
      memoryLimit: String(data.memory_limit || "256 megabytes"),
      statement: Array.isArray(data.statement)
        ? data.statement.map(String).filter(Boolean)
        : [],
      inputSpec: String(data.input_spec || ""),
      outputSpec: String(data.output_spec || ""),
      samples: Array.isArray(data.samples)
        ? (data.samples as ProblemStatementSample[])
        : [],
      source:
        (data.source as ProblemStatementPayload["source"]) || "dataset",
    };

    if (payload.statement.length > 0) {
      memCache.set(key, payload);
      return payload;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveStoredStatement(
  payload: ProblemStatementPayload
): Promise<{ persistedToDb: boolean }> {
  const key = payload.problemId.trim().toUpperCase();
  const normalized: ProblemStatementPayload = {
    ...payload,
    problemId: key,
  };

  getStatementMemoryCache().set(key, normalized);

  const supabase = getSupabaseAdmin();
  if (!supabase) return { persistedToDb: false };

  try {
    const { error } = await supabase.from("cf_statements").upsert(
      {
        problem_id: key,
        name: normalized.name,
        time_limit: normalized.timeLimit,
        memory_limit: normalized.memoryLimit,
        statement: normalized.statement,
        input_spec: normalized.inputSpec,
        output_spec: normalized.outputSpec,
        samples: normalized.samples,
        source: normalized.source,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "problem_id" }
    );
    return { persistedToDb: !error };
  } catch {
    return { persistedToDb: false };
  }
}

/**
 * Parses raw text copied directly from a Codeforces problem page into a
 * structured ProblemStatementPayload (statement paragraphs, input/output specs,
 * time/memory limits, and sample test cases).
 */
export function parsePastedCFStatement(
  problemId: string,
  fallbackName: string,
  rawText: string
): ProblemStatementPayload {
  const clean = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\u00a0/g, " ")
    .trim();

  // Extract time & memory limits if copied from the CF header
  const timeMatch = clean.match(
    /time limit per test\s*\n?\s*([^\n]+)/i
  );
  const memMatch = clean.match(
    /memory limit per test\s*\n?\s*([^\n]+)/i
  );
  const timeLimit = timeMatch?.[1]?.trim() || "2 seconds";
  const memoryLimit = memMatch?.[1]?.trim() || "256 megabytes";

  // Strip common CF header boilerplate lines
  let body = clean
    .replace(/^[\s\S]*?(?:memory limit per test\s*\n?\s*[^\n]+\n?)/i, "")
    .replace(/^(?:input\s*\n\s*standard input\s*\n|output\s*\n\s*standard output\s*\n)/gim, "")
    .trim();

  if (!body) body = clean;

  // Locate major section headers: Input, Output, Examples/Example, Note
  const inputIdx = body.search(/\n\s*Input\s*\n/i);
  const outputIdx = body.search(/\n\s*Output\s*\n/i);
  const exampleIdx = body.search(/\n\s*Examples?\s*\n/i);
  const noteIdx = body.search(/\n\s*Note\s*\n/i);

  const firstSectionIdx = [inputIdx, outputIdx, exampleIdx, noteIdx]
    .filter((i) => i >= 0)
    .sort((a, b) => a - b)[0];

  const statementRaw =
    firstSectionIdx !== undefined ? body.slice(0, firstSectionIdx) : body;

  const statement = statementRaw
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n+/g, " ").trim())
    .filter((p) => p.length > 0 && !/^(copy|standard input|standard output)$/i.test(p));

  const sliceBetween = (start: number, headerRe: RegExp, nextCandidates: number[]) => {
    if (start < 0) return "";
    const afterStart = body.slice(start).replace(headerRe, "");
    const endIdx = nextCandidates
      .filter((i) => i > start)
      .sort((a, b) => a - b)[0];
    const segment =
      endIdx !== undefined
        ? body.slice(start, endIdx).replace(headerRe, "")
        : afterStart;
    return segment.trim();
  };

  const inputSpec = sliceBetween(
    inputIdx,
    /^\n?\s*Input\s*\n/i,
    [outputIdx, exampleIdx, noteIdx]
  );
  const outputSpec = sliceBetween(
    outputIdx,
    /^\n?\s*Output\s*\n/i,
    [exampleIdx, noteIdx]
  );
  const examplesRaw = sliceBetween(
    exampleIdx,
    /^\n?\s*Examples?\s*\n/i,
    [noteIdx]
  );
  const noteText = sliceBetween(noteIdx, /^\n?\s*Note\s*\n/i, []);

  // Parse CF sample input/output pairs (handles "input\nCopy\n...\noutput\nCopy\n...")
  const samples: ProblemStatementSample[] = [];
  if (examplesRaw) {
    const sampleRegex =
      /input\s*(?:\n\s*Copy)?\s*\n([\s\S]*?)\n\s*output\s*(?:\n\s*Copy)?\s*\n([\s\S]*?)(?=\n\s*input\s*(?:\n\s*Copy)?\s*\n|$)/gi;
    let m: RegExpExecArray | null;
    while ((m = sampleRegex.exec(examplesRaw)) !== null && samples.length < 4) {
      const inp = m[1].trim();
      const out = m[2].trim();
      if (inp || out) {
        samples.push({
          input: inp,
          output: out,
          ...(samples.length === 0 && noteText ? { note: noteText } : {}),
        });
      }
    }
  }

  return {
    problemId: problemId.trim().toUpperCase(),
    name: fallbackName || `Codeforces ${problemId.trim().toUpperCase()}`,
    timeLimit,
    memoryLimit,
    statement:
      statement.length > 0 ? statement : [clean.slice(0, 2000)],
    inputSpec,
    outputSpec,
    samples,
    source: "user-paste",
  };
}

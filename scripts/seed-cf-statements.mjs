#!/usr/bin/env node
/**
 * One-time / resumable seeder for `public.cf_statements` in Supabase.
 * Pulls all 9,556 Codeforces problem statements + sample I/O from the public
 * HuggingFace mirror of `open-r1/codeforces` (`1337xyz1337xyz/codeforces-editorial-full-2026-07-16`)
 * via the HuggingFace Datasets Server API.
 *
 * Usage:
 *   npm run seed:statements                   # seeds ALL 9,556 problems
 *   npm run seed:statements -- --limit=1000   # seeds first 1,000 problems
 *   npm run seed:statements -- --offset=1000 --limit=2000
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
  process.exit(1);
}

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const prefix = `--${name}=`;
  const match = args.find((a) => a.startsWith(prefix));
  if (!match) return fallback;
  const n = Number(match.slice(prefix.length));
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

const DATASET = "1337xyz1337xyz/codeforces-editorial-full-2026-07-16";
const TOTAL_DATASET_ROWS = 9556;
const START_OFFSET = getArg("offset", 0);
const TOTAL_LIMIT = getArg("limit", TOTAL_DATASET_ROWS - START_OFFSET);
const PAGE_SIZE = 25;

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function normalizeProblemId(rawId, contestId, index) {
  if (contestId && index) {
    return `${String(contestId).trim()}${String(index).trim().toUpperCase()}`;
  }
  const cleaned = String(rawId || "")
    .trim()
    .replace(/\//g, "")
    .toUpperCase();
  const m = cleaned.match(/^(\d{1,5})([A-Z]\d?)$/);
  return m ? `${m[1]}${m[2]}` : null;
}

function splitParagraphs(text) {
  if (!text || typeof text !== "string") return [];
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function normalizeSamples(rawExamples, note) {
  if (!Array.isArray(rawExamples)) return [];
  const list = rawExamples
    .slice(0, 4)
    .map((ex) => {
      if (!ex || typeof ex !== "object") return null;
      const input = String(ex.input ?? "").trim();
      const output = String(ex.output ?? "").trim();
      if (!input && !output) return null;
      return {
        input,
        output,
        ...(ex.note ? { note: String(ex.note).trim() } : {}),
      };
    })
    .filter(Boolean);

  if (list.length > 0 && note && typeof note === "string" && note.trim() && !list[0].note) {
    list[0].note = note.trim().slice(0, 1000);
  }
  return list;
}

function formatLimit(val, unit, fallback) {
  if (val === null || val === undefined || val === "") return fallback;
  const s = String(val).trim();
  if (/[a-z]/i.test(s)) return s;
  return `${s} ${unit}`;
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchDatasetPage(offset, length, attempt = 1) {
  const url = `https://datasets-server.huggingface.co/rows?dataset=${encodeURIComponent(
    DATASET
  )}&config=default&split=train&offset=${offset}&length=${length}`;

  const headers = { Accept: "application/json" };
  if (process.env.HF_TOKEN) {
    headers.Authorization = `Bearer ${process.env.HF_TOKEN.trim()}`;
  }

  const res = await fetch(url, { headers });

  if (res.status === 429 || res.status >= 500) {
    if (attempt <= 5) {
      const retryAfterSec = Number(res.headers.get("retry-after") || "0");
      const waitMs =
        retryAfterSec > 0 ? retryAfterSec * 1000 : attempt * 5000;
      console.warn(
        `  HF API ${res.status} at offset ${offset} — retrying in ${Math.round(waitMs / 1000)}s (attempt ${attempt}/5)...`
      );
      await sleep(waitMs);
      return fetchDatasetPage(offset, length, attempt + 1);
    }
  }

  if (res.status === 422) {
    const err = new Error("HF_422_SCAN_LIMIT");
    err.code = 422;
    throw err;
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`HF API ${res.status}: ${body.slice(0, 200)}`);
  }
  const json = await res.json();
  return Array.isArray(json.rows) ? json.rows : [];
}

async function fetchRangeAdaptive(offset, length) {
  try {
    return await fetchDatasetPage(offset, length);
  } catch (err) {
    if (err.code === 422 && length > 1) {
      const subSize = length > 10 ? 10 : length > 4 ? 4 : 1;
      const combined = [];
      for (let sub = offset; sub < offset + length; sub += subSize) {
        const chunkLen = Math.min(subSize, offset + length - sub);
        try {
          const part = await fetchRangeAdaptive(sub, chunkLen);
          combined.push(...part);
        } catch (subErr) {
          if (subErr.code === 422 && chunkLen === 1) {
            console.warn(`  Skipping oversized row at offset ${sub} (422)`);
          } else {
            throw subErr;
          }
        }
      }
      return combined;
    }
    throw err;
  }
}

async function run() {
  console.log(
    `Seeding cf_statements from HuggingFace (${DATASET}) — offset=${START_OFFSET}, limit=${TOTAL_LIMIT}...`
  );

  let inserted = 0;
  let skipped = 0;

  for (
    let offset = START_OFFSET;
    offset < START_OFFSET + TOTAL_LIMIT;
    offset += PAGE_SIZE
  ) {
    const batchLen = Math.min(PAGE_SIZE, START_OFFSET + TOTAL_LIMIT - offset);
    let rows;
    try {
      rows = await fetchRangeAdaptive(offset, batchLen);
    } catch (err) {
      console.error(`Failed at offset ${offset}:`, err.message);
      break;
    }

    if (rows.length === 0) {
      console.log("Reached end of dataset.");
      break;
    }

    const records = [];
    const seenInBatch = new Set();

    for (const item of rows) {
      const r = item?.row;
      if (!r) {
        skipped++;
        continue;
      }

      const meta = r.metadata && typeof r.metadata === "object" ? r.metadata : r;
      const problemId = normalizeProblemId(
        meta.id || r.id,
        meta.contest_id,
        meta.index
      );
      const description = meta.description || r.prompt || "";
      const paragraphs = splitParagraphs(description);

      if (!problemId || paragraphs.length === 0 || seenInBatch.has(problemId)) {
        skipped++;
        continue;
      }
      seenInBatch.add(problemId);

      records.push({
        problem_id: problemId,
        name: String(meta.title || `Codeforces ${problemId}`).trim(),
        time_limit: formatLimit(meta.time_limit, "seconds", "2 seconds"),
        memory_limit: formatLimit(meta.memory_limit, "megabytes", "256 megabytes"),
        statement: paragraphs,
        input_spec: String(meta.input_format || "").trim(),
        output_spec: String(meta.output_format || "").trim(),
        samples: normalizeSamples(
          r.sample_tests || meta.examples,
          meta.note
        ),
        source: "dataset",
        updated_at: new Date().toISOString(),
      });
    }

    if (records.length > 0) {
      const { error } = await supabase
        .from("cf_statements")
        .upsert(records, { onConflict: "problem_id" });

      if (error) {
        console.error(
          `Supabase upsert error at offset ${offset}:`,
          error.message
        );
        process.exit(1);
      }
      inserted += records.length;
    }

    if (
      (offset - START_OFFSET) % 250 === 0 ||
      offset + rows.length >= START_OFFSET + TOTAL_LIMIT
    ) {
      console.log(
        `  [${offset + rows.length - START_OFFSET}/${TOTAL_LIMIT}] upserted ${inserted} problems (skipped ${skipped})`
      );
    }

    // Gentle pause so HF Datasets Server never rate-limits us
    await sleep(150);
  }

  console.log(`\nDone! Upserted ${inserted} Codeforces statements into Supabase.`);
}

run().catch((err) => {
  console.error("Seeder crashed:", err);
  process.exit(1);
});

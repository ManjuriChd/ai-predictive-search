import Fuse from "fuse.js";
import type {
  IntelligenceColumnKey,
  IntelligencePage,
  IntelligenceQuery,
  IntelligenceRow,
  SuggestionItem,
} from "@/types/intelligence";

/**
 * Mock backend for a 5,000,000 row dataset without actually storing 5M objects in memory.
 *
 * Strategy:
 * - Data is generated deterministically by `id` (0..TOTAL-1).
 * - Search is "server-side": we fuzzy-match the query against a small universe of model/provider
 *   names (hundreds), then filter generated rows by those matched buckets.
 * - Sorting is also "server-side": we sort only within the requested page window using
 *   a stable pseudo-random distribution + deterministic row fields.
 */

const TOTAL = 5_000_000;
const NETWORK_DELAY_MS = 500;

const PROVIDERS = [
  "Google",
  "OpenAI",
  "Anthropic",
  "Meta",
  "Microsoft",
  "Amazon",
  "Mistral",
  "Cohere",
  "xAI",
  "DeepSeek",
  "Hugging Face",
  "NVIDIA",
  "Alibaba",
  "Baidu",
  "Stability AI",
];

const MODELS = [
  "Gemini 3",
  "Gemini 2.5 Pro",
  "Gemini 2.0 Flash",
  "GPT-5",
  "GPT-4.1",
  "o3",
  "Claude 3.7 Sonnet",
  "Claude 3.5 Haiku",
  "Llama 4",
  "Llama 3.3",
  "Mistral Large",
  "Mixtral 8x22B",
  "Command R+",
  "Grok 3",
  "DeepSeek R1",
  "Qwen 2.5",
  "Yi 34B",
  "Stable Diffusion 4",
  "Sora",
  "Nova",
];

const USE_CASES = [
  "Code Generation",
  "Customer Support",
  "Search",
  "Analytics",
  "Content Creation",
  "Security",
  "Science",
  "Education",
  "Multimodal",
  "Agentic Workflows",
];

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function hash32(x: number) {
  // Deterministic, fast integer hash.
  let h = x | 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

function pick<T>(arr: readonly T[], seed: number) {
  return arr[seed % arr.length]!;
}

function toISODate(daysSinceEpoch: number) {
  const d = new Date(daysSinceEpoch * 86400_000);
  // yyyy-mm-dd
  return d.toISOString().slice(0, 10);
}

function rowById(id: number): IntelligenceRow {
  const h = hash32(id);
  const provider = pick(PROVIDERS, h);
  const modelName = pick(MODELS, hash32(h ^ 0x9e3779b9));
  const useCase = pick(USE_CASES, hash32(h ^ 0x85ebca6b));

  // Launch dates between 2018-01-01 and 2026-12-31.
  const base = Math.floor(new Date("2018-01-01").getTime() / 86400_000);
  const span = 365 * 9;
  const launchDate = toISODate(base + (h % span));

  // "Global usage" & "reliability" are shaped to look realistic but deterministic.
  const globalUsage = (hash32(h ^ 0xc2b2ae35) % 101) as number;
  const reliabilityScore = clamp(
    35 + ((hash32(h ^ 0x27d4eb2f) % 66) as number),
    0,
    100,
  );

  return {
    id,
    modelName,
    provider,
    launchDate,
    useCase,
    globalUsage,
    reliabilityScore,
  };
}

const fuseProviders = new Fuse(PROVIDERS.map((value) => ({ value })), {
  keys: ["value"],
  includeScore: true,
  threshold: 0.35,
});

const fuseModels = new Fuse(MODELS.map((value) => ({ value })), {
  keys: ["value"],
  includeScore: true,
  threshold: 0.35,
});

function normalizeQ(q: string) {
  return q.trim().replace(/\s+/g, " ");
}

type BucketMode = "all" | "fuzzy" | "exact" | "none";
type Buckets = { providers: Set<string>; models: Set<string>; mode: BucketMode };

function exactBuckets(q: string): Buckets {
  const nq = normalizeQ(q);
  const needle = nq.toLowerCase();
  if (!needle) return { providers: new Set(), models: new Set(), mode: "all" };

  const providers = new Set<string>();
  const models = new Set<string>();

  for (const p of PROVIDERS) if (p.toLowerCase() === needle) providers.add(p);
  for (const m of MODELS) if (m.toLowerCase() === needle) models.add(m);

  return { providers, models, mode: providers.size || models.size ? "exact" : "fuzzy" };
}

function fuzzyBuckets(q: string): Buckets {
  const nq = normalizeQ(q);
  if (!nq) return { providers: new Set(PROVIDERS), models: new Set(MODELS), mode: "all" };

  // If the user typed an exact model/provider, prefer strict matching.
  const exact = exactBuckets(nq);
  if (exact.mode === "exact") return exact;

  const providerHits = fuseProviders.search(nq).slice(0, 5);
  const modelHits = fuseModels.search(nq).slice(0, 8);

  // If query is very short, allow more results to reduce "no data" noise.
  const shortBoost = nq.length <= 2;
  const providers = new Set<string>(
    (shortBoost ? providerHits.slice(0, 10) : providerHits).map((h) => h.item.value),
  );
  const models = new Set<string>(
    (shortBoost ? modelHits.slice(0, 14) : modelHits).map((h) => h.item.value),
  );

  // If Fuse yields nothing (rare), fall back to substring match on the universes.
  if (providers.size === 0) {
    for (const p of PROVIDERS) if (p.toLowerCase().includes(nq.toLowerCase())) providers.add(p);
  }
  if (models.size === 0) {
    for (const m of MODELS) if (m.toLowerCase().includes(nq.toLowerCase())) models.add(m);
  }

  // If nothing matched (no fuzzy hit and no substring hit), return "none"
  // so the UI can show a true empty state.
  if (providers.size === 0 && models.size === 0) {
    return { providers: new Set(), models: new Set(), mode: "none" };
  }

  return {
    providers,
    models,
    mode: "fuzzy",
  };
}

function matchesBuckets(row: IntelligenceRow, buckets: Buckets) {
  if (buckets.mode === "none") return false;
  // Exact mode: must match exact model/provider.
  if (buckets.mode === "exact") {
    return buckets.providers.has(row.provider) || buckets.models.has(row.modelName);
  }
  // Fuzzy/all mode: treat buckets as “allowed groups”.
  return buckets.providers.has(row.provider) || buckets.models.has(row.modelName);
}

function compareBy(
  sortKey: IntelligenceColumnKey,
  sortDir: "asc" | "desc",
): (left: IntelligenceRow, right: IntelligenceRow) => number {
  const dir = sortDir === "asc" ? 1 : -1;
  return (left, right) => {
    const av = left[sortKey];
    const bv = right[sortKey];
    if (av === bv) return (left.id - right.id) * dir;
    if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
    return String(av).localeCompare(String(bv)) * dir;
  };
}

async function delay(ms: number) {
  await new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export async function fetchIntelligencePage(query: IntelligenceQuery): Promise<IntelligencePage> {
  const { q, sortKey, sortDir, offset, limit } = query;
  await delay(NETWORK_DELAY_MS);

  const buckets = fuzzyBuckets(q);
  if (buckets.mode === "none") {
    return { rows: [], total: 0 };
  }

  // Approximate total count from bucket sizes (fast, stable, “server-like”).
  // We pretend matches are distributed uniformly over TOTAL by bucket coverage.
  const coverage = clamp(
    (buckets.providers.size / PROVIDERS.length) * 0.55 +
      (buckets.models.size / MODELS.length) * 0.65,
    0.02,
    1,
  );
  const estimatedTotal = Math.floor(TOTAL * coverage);

  // We must generate enough rows to fill [offset, offset+limit), after filtering.
  // To keep this fast, scan forward from a deterministic start position.
  const rows: IntelligenceRow[] = [];
  const startId = (hash32(offset) % TOTAL) | 0;
  let id = startId;
  let scanned = 0;
  const maxScan = 50_000; // cap work per call

  while (rows.length < limit && scanned < maxScan) {
    const row = rowById(id);
    if (matchesBuckets(row, buckets)) rows.push(row);
    id = (id + 1) % TOTAL;
    scanned++;
  }

  rows.sort(compareBy(sortKey, sortDir));

  return {
    rows,
    total: estimatedTotal,
  };
}

export async function fetchSuggestions(q: string): Promise<SuggestionItem[]> {
  await delay(150);
  const nq = normalizeQ(q);
  if (!nq) return [];

  const providerHits = fuseProviders.search(nq).slice(0, 6);
  const modelHits = fuseModels.search(nq).slice(0, 6);

  const out: SuggestionItem[] = [];
  for (const h of modelHits) {
    out.push({ kind: "model", value: h.item.value, score: h.score ?? 0.5 });
  }
  for (const h of providerHits) {
    out.push({ kind: "provider", value: h.item.value, score: h.score ?? 0.5 });
  }

  // Sort best-first, stable by value.
  out.sort((a, b) => (a.score - b.score) || a.value.localeCompare(b.value));
  return out.slice(0, 8);
}

export function getTotalUniverseSize() {
  return TOTAL;
}


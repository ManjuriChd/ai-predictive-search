export type SortDir = "asc" | "desc";

export type IntelligenceColumnKey =
  | "modelName"
  | "provider"
  | "launchDate"
  | "useCase"
  | "globalUsage"
  | "reliabilityScore";

export interface IntelligenceRow {
  id: number;
  modelName: string;
  provider: string;
  launchDate: string; // ISO yyyy-mm-dd
  useCase: string;
  globalUsage: number; // 0..100, represents relative usage
  reliabilityScore: number; // 0..100
}

export interface IntelligenceQuery {
  q: string;
  sortKey: IntelligenceColumnKey;
  sortDir: SortDir;
  offset: number;
  limit: number;
}

export interface IntelligencePage {
  rows: IntelligenceRow[];
  total: number;
}

export interface SuggestionItem {
  kind: "model" | "provider";
  value: string;
  score: number; // 0..1 where 0 is best
}


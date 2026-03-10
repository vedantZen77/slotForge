// ─────────────────────────────────────────────
// Raw config shape as it comes from JSON files
// ─────────────────────────────────────────────

export interface RawConfig {
  name: string;
  type?: string;           // e.g. "spineAnimation", "systemText", "uiButton"
  description?: string;
  definition?: Record<string, unknown>;
  [key: string]: unknown;  // any extra top-level fields
}

// ─────────────────────────────────────────────
// After reading — we know which file it came from
// ─────────────────────────────────────────────

export interface LoadedConfig extends RawConfig {
  _meta: {
    sourceFile: string;    // e.g. "game1/antiBet/behaviors.json"
    gameName: string;      // e.g. "game1"
    fileName: string;      // e.g. "behaviors.json"
  };
}

// ─────────────────────────────────────────────
// Shape = the structural fingerprint of a config
// e.g. "name|type|definition.tweenEntries|definition.flags"
// ─────────────────────────────────────────────

export interface ConfigShape {
  shapeKey: string;           // unique fingerprint string
  topLevelKeys: string[];     // ["name", "type", "definition"]
  definitionKeys: string[];   // keys inside definition: ["tweenEntries", "flags"]
  typeValue: string;          // the "type" field value, or "unknown"
}

// ─────────────────────────────────────────────
// A detected pattern = group of configs with same shape
// ─────────────────────────────────────────────

export interface Pattern {
  shapeKey: string;
  typeValue: string;
  definitionKeys: string[];
  count: number;
  appearsInGames: string[];       // which games have this pattern
  examples: LoadedConfig[];       // up to 3 sample configs
  templateName: string;           // suggested template name
}

// ─────────────────────────────────────────────
// Generated template — ready to use
// ─────────────────────────────────────────────

export interface Template {
  _templateMeta: {
    patternType: string;
    definitionShape: string[];
    generatedFrom: number;        // how many configs it was derived from
    appearsInGames: string[];
  };
  name: string;
  type: string;
  definition: Record<string, unknown>;
}

// ─────────────────────────────────────────────
// Final analysis report
// ─────────────────────────────────────────────

export interface AnalysisReport {
  summary: {
    totalConfigs: number;
    totalFiles: number;
    totalGames: number;
    uniquePatterns: number;
    sharedPatterns: number;      // patterns in 2+ games
  };
  patterns: Pattern[];
  typeBreakdown: Record<string, number>;   // { spineAnimation: 12, systemText: 34 }
  gameBreakdown: Record<string, number>;   // { game1: 120, game2: 95 }
}

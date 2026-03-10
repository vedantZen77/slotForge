import fs from "fs";
import path from "path";
import type { RawConfig, LoadedConfig } from "../types/index.js";

// ─────────────────────────────────────────────
// Strip JS-style comments from JSON strings
// (your configs have // comments which isn't valid JSON)
// ─────────────────────────────────────────────

function stripComments(content: string): string {
  return content
    .replace(/\/\/.*$/gm, "")           // remove // single-line comments
    .replace(/\/\*[\s\S]*?\*\//g, "")   // remove /* block comments */
    .replace(/,\s*([\]}])/g, "$1");     // remove trailing commas
}

// ─────────────────────────────────────────────
// Parse a single JSON file safely
// Returns array of configs (files can contain arrays or single objects)
// ─────────────────────────────────────────────

function parseConfigFile(filePath: string): RawConfig[] {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const cleaned = stripComments(raw);
    const parsed = JSON.parse(cleaned);

    // file can be an array of configs OR a single config object
    if (Array.isArray(parsed)) return parsed as RawConfig[];
    if (typeof parsed === "object" && parsed !== null) return [parsed as RawConfig];

    return [];
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`  ⚠️  Could not parse: ${filePath}\n     ${message}`);
    return [];
  }
}

// ─────────────────────────────────────────────
// Recursively find all .json files in a folder
// ─────────────────────────────────────────────

function findJsonFiles(folder: string): string[] {
  const results: string[] = [];

  if (!fs.existsSync(folder)) {
    throw new Error(`Folder not found: ${folder}`);
  }

  function walk(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith(".json")) {
        results.push(fullPath);
      }
    }
  }

  walk(folder);
  return results;
}

// ─────────────────────────────────────────────
// Main: read all configs from one or more game folders
// ─────────────────────────────────────────────

export interface ReadResult {
  configs: LoadedConfig[];
  filesRead: number;
  errors: string[];
}

export function readConfigFolders(folders: string[]): ReadResult {
  const configs: LoadedConfig[] = [];
  const errors: string[] = [];
  let filesRead = 0;

  for (const folder of folders) {
    // derive game name from the folder name
    const gameName = path.basename(folder);

    let jsonFiles: string[];
    try {
      jsonFiles = findJsonFiles(folder);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(message);
      continue;
    }

    for (const filePath of jsonFiles) {
      const rawConfigs = parseConfigFile(filePath);
      filesRead++;

      for (const cfg of rawConfigs) {
        // attach metadata so we always know where a config came from
        const loaded: LoadedConfig = {
          ...cfg,
          _meta: {
            sourceFile: filePath,
            gameName,
            fileName: path.basename(filePath),
          },
        };
        configs.push(loaded);
      }
    }
  }

  return { configs, filesRead, errors };
}
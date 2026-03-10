import type { Pattern, Template, LoadedConfig } from "../types/index.js";

// ─────────────────────────────────────────────
// Detect what a value "type" is for placeholder logic
// ─────────────────────────────────────────────

type ValueKind = "string" | "number" | "boolean" | "array" | "object" | "null";

function getValueKind(value: unknown): ValueKind {
  if (value === null) return "null";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  if (typeof value === "string") return "string";
  if (Array.isArray(value)) return "array";
  if (typeof value === "object") return "object";
  return "string";
}

// ─────────────────────────────────────────────
// For a given key, look at all example values and
// decide what the template placeholder should be
// ─────────────────────────────────────────────

function resolveTemplatePlaceholder(
  key: string,
  examples: LoadedConfig[]
): unknown {
  // collect all values for this definition key across examples
  const values = examples
    .map((e) => (e.definition as Record<string, unknown>)?.[key])
    .filter((v) => v !== undefined);

  if (values.length === 0) return `{{${key}}}`;

  const kinds = [...new Set(values.map(getValueKind))];
  const dominantKind = kinds[0];

  // if all examples share the same value → keep it as default
  const allSame = values.every(
    (v) => JSON.stringify(v) === JSON.stringify(values[0])
  );
  if (allSame) return values[0];

  // varies across examples → make it a placeholder
  switch (dominantKind) {
    case "string":
      return `{{${key}}}`;
    case "number":
      return 0;
    case "boolean":
      return false;
    case "array":
      return [];
    case "object":
      return {};
    default:
      return `{{${key}}}`;
  }
}

// ─────────────────────────────────────────────
// Build the definition block of a template
// by merging all example definitions
// ─────────────────────────────────────────────

function buildDefinitionTemplate(
  examples: LoadedConfig[]
): Record<string, unknown> {
  const examplesWithDef = examples.filter((e) => e.definition);
  if (examplesWithDef.length === 0) return {};

  // union of all definition keys across examples
  const allDefKeys = [
    ...new Set(
      examplesWithDef.flatMap((e) =>
        Object.keys(e.definition as Record<string, unknown>)
      )
    ),
  ];

  const template: Record<string, unknown> = {};

  for (const key of allDefKeys) {
    template[key] = resolveTemplatePlaceholder(key, examplesWithDef);
  }

  return template;
}

// ─────────────────────────────────────────────
// Generate a single template from a pattern
// ─────────────────────────────────────────────

export function generateTemplate(pattern: Pattern): Template {
  const definition = buildDefinitionTemplate(pattern.examples);

  return {
    _templateMeta: {
      patternType: pattern.typeValue,
      definitionShape: pattern.definitionKeys,
      generatedFrom: pattern.count,
      appearsInGames: pattern.appearsInGames,
    },
    name: `{{componentName}}`,
    type: pattern.typeValue,
    definition,
  };
}

// ─────────────────────────────────────────────
// Generate templates for ALL patterns at once
// ─────────────────────────────────────────────

export function generateAllTemplates(
  patterns: Pattern[]
): Map<string, Template> {
  const templates = new Map<string, Template>();

  for (const pattern of patterns) {
    const template = generateTemplate(pattern);
    templates.set(pattern.templateName, template);
  }

  return templates;
}
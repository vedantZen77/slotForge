import path from "path";
import { readConfigFolders } from "./configReader.js";
import { analyzePatterns } from "./patternEngine.js";
import { generateAllTemplates } from "./templateEngine.js";
import type { AnalysisReport, Template } from "../types/index.js";

// ─────────────────────────────────────────────
// Simple coloured output without importing chalk
// (works in any Node env)
// ─────────────────────────────────────────────

const c = {
  reset:  "\x1b[0m",
  bold:   "\x1b[1m",
  dim:    "\x1b[2m",
  cyan:   "\x1b[36m",
  green:  "\x1b[32m",
  yellow: "\x1b[33m",
  blue:   "\x1b[34m",
  magenta:"\x1b[35m",
  red:    "\x1b[31m",
  white:  "\x1b[37m",
};

function color(text: string, ...codes: string[]) {
  return codes.join("") + text + c.reset;
}

function printDivider(char = "─", width = 60) {
  console.log(color(char.repeat(width), c.dim));
}

// ─────────────────────────────────────────────
// Print the analysis report
// ─────────────────────────────────────────────

function printReport(report: AnalysisReport) {
  console.log("\n");
  console.log(color("  ███████╗██╗      ██████╗ ████████╗", c.cyan, c.bold));
  console.log(color("  ██╔════╝██║     ██╔═══██╗╚══██╔══╝", c.cyan, c.bold));
  console.log(color("  ███████╗██║     ██║   ██║   ██║   ", c.cyan, c.bold));
  console.log(color("  ╚════██║██║     ██║   ██║   ██║   ", c.cyan, c.bold));
  console.log(color("  ███████║███████╗╚██████╔╝   ██║   ", c.cyan, c.bold));
  console.log(color("  ╚══════╝╚══════╝ ╚═════╝    ╚═╝   ", c.cyan, c.bold));
  console.log(color("  SlotForge — Config Pattern Analyzer v1.0", c.dim));
  console.log("\n");

  // ── Summary ──────────────────────────────────
  printDivider("═");
  console.log(color("  SUMMARY", c.bold, c.white));
  printDivider("═");

  const s = report.summary;
  console.log(`  ${color("Total configs:  ", c.dim)} ${color(String(s.totalConfigs), c.green, c.bold)}`);
  console.log(`  ${color("Files read:     ", c.dim)} ${color(String(s.totalFiles), c.green)}`);
  console.log(`  ${color("Games scanned:  ", c.dim)} ${color(String(s.totalGames), c.green)}`);
  console.log(`  ${color("Patterns found: ", c.dim)} ${color(String(s.uniquePatterns), c.yellow, c.bold)}`);
  console.log(`  ${color("Shared patterns:", c.dim)} ${color(String(s.sharedPatterns), c.magenta)} ${color("(appear in 2+ games)", c.dim)}`);
  console.log();

  // ── Type breakdown ───────────────────────────
  printDivider();
  console.log(color("  CONFIG TYPES FOUND", c.bold, c.white));
  printDivider();

  const typeEntries = Object.entries(report.typeBreakdown).sort(
    ([, a], [, b]) => b - a
  );

  for (const [type, count] of typeEntries) {
    const bar = "█".repeat(Math.ceil(count / 1));
    const paddedType = type.padEnd(30);
    console.log(
      `  ${color(paddedType, c.cyan)}  ${color(bar, c.yellow)}  ${color(String(count), c.bold)}`
    );
  }
  console.log();

  // ── Per-game breakdown ───────────────────────
  if (Object.keys(report.gameBreakdown).length > 1) {
    printDivider();
    console.log(color("  CONFIGS PER GAME", c.bold, c.white));
    printDivider();

    for (const [game, count] of Object.entries(report.gameBreakdown)) {
      console.log(`  ${color(game.padEnd(20), c.blue)}  ${color(String(count), c.bold)} configs`);
    }
    console.log();
  }

  // ── Patterns ────────────────────────────────
  printDivider("═");
  console.log(color("  DETECTED PATTERNS", c.bold, c.white));
  printDivider("═");

  for (let i = 0; i < report.patterns.length; i++) {
    const p = report.patterns[i];
    const shared = p.appearsInGames.length > 1
      ? color(` ★ shared across ${p.appearsInGames.length} games`, c.magenta)
      : color(` (${p.appearsInGames[0]})`, c.dim);

    console.log(
      `  ${color(String(i + 1).padStart(2) + ".", c.dim)} ` +
      `${color(p.templateName, c.yellow, c.bold)}${shared}`
    );
    console.log(
      `      ${color("type:", c.dim)} ${color(p.typeValue, c.cyan)}  ` +
      `${color("count:", c.dim)} ${color(String(p.count), c.green)}  ` +
      `${color("def keys:", c.dim)} ${color("[" + p.definitionKeys.join(", ") + "]", c.dim)}`
    );

    if (p.examples.length > 0) {
      const names = p.examples.map((e) => e.name).join(", ");
      console.log(`      ${color("e.g.", c.dim)} ${color(names, c.white)}`);
    }
    console.log();
  }
}

// ─────────────────────────────────────────────
// Print generated templates (first 3)
// ─────────────────────────────────────────────

function printTemplates(templates: Map<string, Template>) {
  printDivider("═");
  console.log(color("  GENERATED TEMPLATES (sample)", c.bold, c.white));
  printDivider("═");

  let shown = 0;
  for (const [name, template] of templates.entries()) {
    if (shown >= 3) {
      console.log(color(`  ... and ${templates.size - 3} more templates`, c.dim));
      break;
    }

    console.log(color(`\n  ▶ ${name}`, c.yellow, c.bold));
    console.log(color("  " + "─".repeat(40), c.dim));

    const display = {
      name: template.name,
      type: template.type,
      definition: template.definition,
    };

    const lines = JSON.stringify(display, null, 2).split("\n");
    for (const line of lines) {
      console.log("  " + color(line, c.white));
    }
    shown++;
  }

  console.log();
}

// ─────────────────────────────────────────────
// Entry point
// ─────────────────────────────────────────────

async function main() {
  // get folders from CLI args, default to the sample configs
  const args = process.argv.slice(2);
  const folders =
    args.length > 0
      ? args.map((a) => path.resolve(a))
      : [path.resolve("configs")];

  console.log(color(`\n  Scanning: ${folders.join(", ")}`, c.dim));

  // ── Step 1: Read ──────────────────────────
  const { configs, filesRead, errors } = readConfigFolders(folders);

  if (errors.length > 0) {
    for (const err of errors) {
      console.error(color(`  ✗ ${err}`, c.red));
    }
  }

  console.log(color(`  Read ${filesRead} files, found ${configs.length} configs\n`, c.dim));

  if (configs.length === 0) {
    console.error(color("  No configs found. Check the folder paths.", c.red));
    process.exit(1);
  }

  // ── Step 2: Analyze ───────────────────────
  const report = analyzePatterns(configs);

  // ── Step 3: Generate templates ────────────
  const templates = generateAllTemplates(report.patterns);

  // ── Step 4: Print ─────────────────────────
  printReport(report);
  printTemplates(templates);

  printDivider("═");
  console.log(color("  ✓ Phase 1 complete — Core Engine working\n", c.green, c.bold));
}

main().catch((err) => {
  console.error(color("\n  Fatal error:", c.red), err);
  process.exit(1);
});
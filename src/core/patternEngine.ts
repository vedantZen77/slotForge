import type {
    LoadedConfig,
    ConfigShape,
    Pattern,
    AnalysisReport,
} from "../types/index.js";

// ─────────────────────────────────────────────
// Extract the structural "shape" of a config
// Shape = what keys exist, not what values they hold
// ─────────────────────────────────────────────

function extractShape(config: LoadedConfig): ConfigShape {
    // top-level keys excluding our injected _meta
    const topLevelKeys = Object.keys(config)
        .filter((k) => k !== "_meta")
        .sort();

    // keys inside definition (if it exists)
    const definitionKeys = config.definition
        ? Object.keys(config.definition).sort()
        : [];

    const typeValue =
        typeof config.type === "string" ? config.type : "unknown";

    // fingerprint — combines type + definition structure
    const shapeKey = [
        `type:${typeValue}`,
        `def:[${definitionKeys.join(",")}]`,
    ].join("|");

    return { shapeKey, topLevelKeys, definitionKeys, typeValue };
}

// ─────────────────────────────────────────────
// Suggest a human-readable template name
// based on the type value
// ─────────────────────────────────────────────

function suggestTemplateName(
    typeValue: string,
    definitionKeys: string[],
    existingNames: Set<string>   // ← add this param
): string {
    const knownNames: Record<string, string> = {
        messageConverter: "StateMachine",
        messageLogger: "Logger",
        setDataOnMessage: "DataBinding",
        changePropertiesOnState: "EnabilityController",
        changePropertiesOnMessage: "PropertyController",
        tweenOnMessage: "Tween",
        spineAnimation: "SpineAnimation",
        systemText: "SystemText",
        graphics: "Graphics",
        uiButton: "UIButton",
        uiPanel: "UIPanel",
        sprite: "Sprite",
        bitmapText: "BitmapText",
        messageProxy: "MessageProxy",
        audioSource: "AudioSource",
        particleEmitter: "ParticleEmitter",
        actionSequencer: "ActionSequencer",
        shake: "Shake",
        slideShow: "SlideShow",
        symbolMatrix: "SymbolMatrix",
    };

    // base name — from known map or from type value
    let base =
        knownNames[typeValue] ??
        (typeValue !== "unknown"
            ? typeValue.replace(/^[a-z]/, (c) => c.toUpperCase())  // capitalise first letter
            : null);

    // for unknowns — use first 2 def keys max (short version)
    if (!base) {
        if (definitionKeys.length > 0) {
            base = definitionKeys
                .slice(0, 2)
                .map((k) => k.charAt(0).toUpperCase() + k.slice(1, 15))  // max 15 chars per key
                .join("_");
        } else {
            base = "Container";
        }
    }

    const candidate = `${base}Template`;

    // if name already used — append a number suffix
    if (!existingNames.has(candidate)) {
        existingNames.add(candidate);
        return candidate;
    }

    let i = 2;
    while (existingNames.has(`${base}_${i}Template`)) i++;
    const unique = `${base}_${i}Template`;
    existingNames.add(unique);
    return unique;
}

// ─────────────────────────────────────────────
// Group configs by shape — this is the core discovery
// ─────────────────────────────────────────────

export function analyzePatterns(configs: LoadedConfig[]): AnalysisReport {
    // Map: shapeKey → configs that match this shape
    const shapeGroups = new Map<string, LoadedConfig[]>();
    const shapeMetaMap = new Map<string, ConfigShape>();
    const usedNames = new Set<string>();

    for (const config of configs) {
        const shape = extractShape(config);

        if (!shapeGroups.has(shape.shapeKey)) {
            shapeGroups.set(shape.shapeKey, []);
            shapeMetaMap.set(shape.shapeKey, shape);
        }

        shapeGroups.get(shape.shapeKey)!.push(config);
    }

    // Build Pattern objects from the groups
    const patterns: Pattern[] = [];

    for (const [shapeKey, group] of shapeGroups.entries()) {
        const shapeMeta = shapeMetaMap.get(shapeKey)!;

        // which games does this pattern appear in?
        const appearsInGames = [
            ...new Set(group.map((c) => c._meta.gameName)),
        ];

        patterns.push({
            shapeKey,
            typeValue: shapeMeta.typeValue,
            definitionKeys: shapeMeta.definitionKeys,
            count: group.length,
            appearsInGames,
            examples: group.slice(0, 3),
            templateName: suggestTemplateName(
                shapeMeta.typeValue,
                shapeMeta.definitionKeys,
                usedNames           // ← pass it in
            ),
        });
    }

    // Sort: most frequent first
    patterns.sort((a, b) => b.count - a.count);

    // ── Breakdowns ──────────────────────────────

    const typeBreakdown: Record<string, number> = {};
    const gameBreakdown: Record<string, number> = {};

    for (const config of configs) {
        const t = typeof config.type === "string" ? config.type : "unknown";
        typeBreakdown[t] = (typeBreakdown[t] ?? 0) + 1;

        const g = config._meta.gameName;
        gameBreakdown[g] = (gameBreakdown[g] ?? 0) + 1;
    }

    const sharedPatterns = patterns.filter(
        (p) => p.appearsInGames.length > 1
    ).length;

    const uniqueFiles = new Set(configs.map((c) => c._meta.sourceFile)).size;
    const uniqueGames = new Set(configs.map((c) => c._meta.gameName)).size;

    return {
        summary: {
            totalConfigs: configs.length,
            totalFiles: uniqueFiles,
            totalGames: uniqueGames,
            uniquePatterns: patterns.length,
            sharedPatterns,
        },
        patterns,
        typeBreakdown,
        gameBreakdown,
    };
}
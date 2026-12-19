import type { AtlasTone } from '@/types/terrain';

export type { AtlasTone };

export const RELIEF = {
    base: 0.1,
    baseSigma: 32,
    hills: 0.4,
    mount: 1,
    spinePow: 1.5,
    ridgeMix: 0.45,
    liftK: 0.04,
    liftSteps: 48,
    zPx: 0.09,
} as const;

export const ATLAS_SHADOW = {
    steps: 20,
    step: 1.6,
    penumbraK: 3,
    bias: 1,
    fadeDist: 32,
    blurRadius: 1.5,
} as const;

export const STAMP_GRADE = { desat: 0.2, mul: 1.06, tintMix: 0.3 } as const;

export const STAMP_LAND_TINT = [0.5, 0.48, 0.3] as const;

// CPU-side land tint of manual symbols; `mount` covers mountain-like categories. Not a define, so the inkarnate shader text is untouched.
export const STAMP_TINTS = { base: STAMP_LAND_TINT, mount: STAMP_LAND_TINT } as const;

// Contact seat of a symbol stamp: AO under the footprint, a soft cast toward SE (NW light) and a ground blend over the sprite's base rows.
export const STAMP_SEAT = { ao: 0.45, cast: 0.5, castX: 0.6, castY: 0.2, edgeDark: 0.6, edgePx: 1.6, fadeLo: 0.76, fadeHi: 0.9, groundMix: 0.45, groundDark: 0.75, fadeA: 0.35 } as const;

export const ATLAS_FX = { landBoost: 0.2 } as const;

export const SNOW_LINE = { height: 0.6, snowShift: 0.2 } as const;

export const ATLAS_BIOME_MIX = { snow: 0.95, forestFloor: 0.6, desert: 0.94 } as const;

export const ATLAS_CARPET = {
    overlapX: 0.42,
    overlapY: 0.24,
    jitter: 0.35,
    forest: { lo: 0.35, hi: 0.6 },
    mount: { lo: 0.3, hi: 0.55 },
    treeSize: { edge: 0.8, core: 1, jitter: 0.15 },
    mountSize: { edge: 0.75, core: 1.05, jitter: 0.2 },
    hillSize: { edge: 0.55, core: 0.75, jitter: 0.2 },
    clusterK: 0.6,
    clusterCells: 3,
    maxStamps: 30000,
    scale: 0.65,
    clearK: 1.1,
    miniPx: 144,
    atlasPad: 8,
    // Weights per layer; a biome whose weights sum below 1 thins out (the remainder draws nothing).
    sets: {
        forest: {
            density: 1,
            grass: { tree: 0.65, pine: 0.35 },
            steppe: { pine: 1 },
            snow: { 'pine-snow': 1 },
            jungle: { 'jungle-tree': 0.6, palm: 0.4 },
            swamp: { 'swamp-tree': 0.5, bush: 0.35 },
            dead: { 'tree-dead': 0.7 },
            enchanted: { 'wm-tree-broadleaf': 0.6, 'wm-forest-clump': 0.4 },
        },
        mount: { density: 1, rangeWeight: 0 },
        hills: { density: 0.3 },
        snow: { density: 0.3 },
        desert: { density: 0.12, weights: { dune: 0.7, rock: 0.15, cactus: 0.15 } },
        badlands: { density: 0.1, weights: { boulder: 0.5, rock: 0.5 } },
        grass: { density: 0.03 },
        crystal: { density: 0.15 },
        necrotic: { density: 0.25, weights: { 'tree-dead': 0.7 } },
        cave: { density: 0.08, weights: { rock: 0.6, boulder: 0.4 } },
    },
} as const;

// Magic-ground and weather look: the 0/1 switches gate `motes` (fireflies and spores), `necroGlow` (cracks), `enchant` (light forest floor) and `weather` (sandstorm and blizzard); the colours are the muted tone's, bright overrides them. `sandWind` is the wind's downward slope, `sandSpeed` its drift in ref px per second.
export const ATLAS_LOOK = {
    motes: 1,
    moteCell: 24,
    moteProb: 0.9,
    moteR: 4,
    moteInk: 0.45,
    necroGlow: 1,
    enchant: 1,
    weather: 1,
    streakLen: 150,
    sandWind: 0.22,
    sandSpeed: 90,
    inkWeather: 0.55,
    sandColor: [0.86, 0.75, 0.54],
    snowColor: [0.8, 0.88, 0.95],
    sandInk: [0.45, 0.3, 0.12],
    snowInk: [0.4, 0.35, 0.3],
    moteNecro: [0.5, 0.85, 0.4],
    moteElf: [0.93, 0.85, 0.58],
    moteInkColor: [0.27, 0.2, 0.1],
    necroGlowColor: [0.3, 0.55, 0.27],
    enchantColor: [0.66, 0.72, 0.44],
} as const;

// Sand relief (`shade` multiplies the hillshade contrast, dunes are wind-aligned ridged noise of `duneW` x `duneL` ref px at angle `wind`) and steppe softness; `on` 0 keeps the branch out of the shader.
export const ATLAS_SAND = {
    on: 0,
    shade: 0,
    dune: 0,
    duneShade: 0,
    duneLit: 3,
    duneW: 14,
    duneL: 70,
    wind: 0.5,
    mottle: 0,
    low: [0.8, 0.62, 0.42],
    high: [1.1, 1.06, 0.95],
} as const;

// `lo`/`hi` are the edges of the steppe blend, `flat` flattens the ground texture, `mottle` adds broad tonal drift, `shade` boosts the hillshade.
export const ATLAS_STEPPE = { lo: 0.42, hi: 0.58, flat: 0, mottle: 0, shade: 0 } as const;

export const ATLAS_LIGHT = [-0.55, -0.83, 0.9] as const;

export const ATLAS_SHADE = { lo: 0.88, hi: 1.12, cast: 0.05, cavity: 0.06, edge: 0.12, vignette: 0.12 } as const;

export const ATLAS_SEA_INKARNATE = { seaDeep: [0.24, 0.32, 0.34], seaShallow: [0.36, 0.45, 0.45] } as const;

export const ATLAS_PALETTE = {
    ...ATLAS_SEA_INKARNATE,
    grass: [0.62, 0.57, 0.36],
    dry: [0.8, 0.65, 0.32],
    rock: [0.56, 0.5, 0.4],
    snow: [0.92, 0.91, 0.86],
    beach: [0.8, 0.68, 0.42],
    coastInk: [0.1, 0.09, 0.07],
    forestDark: [0.13, 0.3, 0.1],
    forestLight: [0.29, 0.46, 0.14],
    forestFloor: [0.27, 0.28, 0.15],
    steppe: [0.64, 0.58, 0.31],
    necro: [0.44, 0.45, 0.35],
    cave: [0.3, 0.34, 0.4],
} as const;

export const ATLAS_CLOUDS = { lo: 0.2, hi: 0.5, noise: 0.45, scale: 44, alpha: 0.94, shadow: 0.22, shadowDx: 7, shadowDy: 9, rim: 3, rimPx: 3, under: 0.84 } as const;

export const ATLAS_GRADE = { desat: 0, warm: 0.09, lift: 0.02, haze: 0.06 } as const;

// The sea has its own grade; only land follows ATLAS_GRADE.
export const ATLAS_SEA_GRADE = { desat: 0.12, warm: 0.04, lift: 0.09 } as const;

export const ATLAS_COAST = {
    beachPx: 1.6,
    beachSoft: 0.8,
    inkPx: 0.8,
    ink: 0.5,
    foamPx: 2,
    foam: 0.45,
    rippleLevels: [0.42, 0.34, 0.27],
    rippleW: 0.9,
    rippleFade: 0.55,
} as const;

// Coast glow over the sea (`coastRock` scales the cliff band along coasts, `seaTex` the sea texture's weight, `hueMix`/`hueChroma` the strength and chroma cap of a symbol's manual hue, `seaNoise` the dither on the shallow-water field): `px` is the reach in ref px, measured on the wide land blur (`sigma` ref px); `k` 0 keeps the branch out of the shader.
export const ATLAS_GLOW = { k: 0, px: 23, gamma: 1.6, sigma: 18, coastRock: 1, seaTex: 0.6, hueMix: 0.8, hueChroma: 1, seaNoise: 1, color: [0.92, 0.96, 0.97] } as const;

// Slope of the logistic fit to a Gaussian edge, used to invert the wide land blur into a distance.
export const GLOW_LOGIT_K = 1.702;

// Manual symbol hue: placement jitter stays within ±8 degrees, so `min` is the smallest |hue| (deg) that tints a stamp; the shader fades the shift out between `satLo` and `satHi` of a pixel's saturation.
export const STAMP_HUE = { min: 8, satLo: 0.25, satHi: 0.85 } as const;

// Map label colours of a tone that brings its own ink (inkarnate takes them from the style palette).
export const ATLAS_LABELS = {
    halo: 'rgba(250,240,214,0.85)',
    region: { fill: 'rgb(52,34,18)', bold: 0.045 },
    sea: { fill: 'rgb(28,52,100)', bold: 0.045 },
    city: { fill: 'rgb(176,28,22)', bold: 0.02 },
    area: { fill: 'rgb(34,104,52)', bold: 0.02 },
} as const;

const f = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));

const upper = (s: string): string => s.replace(/([A-Z])/g, '_$1').toUpperCase();

const vec = (v: readonly number[]): string => `vec${v.length}(${v.map(f).join(',')})`;

const ATLAS_BASE = {
    relief: RELIEF,
    shadow: ATLAS_SHADOW,
    stampGrade: STAMP_GRADE,
    stampSeat: STAMP_SEAT,
    snowLine: SNOW_LINE,
    biomeMix: ATLAS_BIOME_MIX,
    shade: ATLAS_SHADE,
    clouds: ATLAS_CLOUDS,
    fx: ATLAS_FX,
    palette: ATLAS_PALETTE,
    seaGrade: ATLAS_SEA_GRADE,
    coast: ATLAS_COAST,
    grade: ATLAS_GRADE,
    carpet: ATLAS_CARPET,
    glow: ATLAS_GLOW,
    stampTints: STAMP_TINTS,
    look: ATLAS_LOOK,
    sand: ATLAS_SAND,
    steppe: ATLAS_STEPPE,
} as const;

type Loose<T> = {
    -readonly [P in keyof T]: T[P] extends number ? number : T[P] extends readonly number[] ? number[] : T[P] extends object ? Loose<T[P]> : T[P];
};

type DeepPartial<T> = { [P in keyof T]?: T[P] extends readonly unknown[] ? T[P] : T[P] extends object ? DeepPartial<T[P]> : T[P] };

export type AtlasTables = { [K in keyof typeof ATLAS_BASE]: Loose<(typeof ATLAS_BASE)[K]> };

export type AtlasToneOverrides = { [K in keyof AtlasTables]?: DeepPartial<AtlasTables[K]> };

// Numbers per tone, layered over the base tables; `inkarnate` is the base itself.
export const ATLAS_TONES: Record<AtlasTone, AtlasToneOverrides> = {
    inkarnate: {},
    bright: {
        palette: {
            seaDeep: [0.47, 0.67, 0.86],
            seaShallow: [0.56, 0.77, 0.97],
            grass: [0.68, 0.78, 0.34],
            steppe: [0.74, 0.78, 0.35],
            dry: [0.56, 0.4, 0.16],
            beach: [0.62, 0.5, 0.28],
            rock: [0.52, 0.45, 0.38],
            necro: [0.36, 0.32, 0.27],
            cave: [0.4, 0.38, 0.42],
            forestLight: [0.55, 0.69, 0.47],
            forestDark: [0.44, 0.58, 0.38],
            forestFloor: [0.46, 0.48, 0.34],
        },
        relief: { base: 0.05, hills: 0.28 },
        seaGrade: { desat: 0, warm: 0, lift: 0 },
        shade: { lo: 0.95, hi: 1.22, cast: 0.06, edge: 0.04, vignette: 0 },
        grade: { desat: -0.06, warm: 0.04, haze: 0 },
        stampGrade: { desat: 0.3, mul: 1.1, tintMix: 0.4 },
        stampTints: { base: [0.45, 0.5, 0.4], mount: [0.56, 0.48, 0.4] },
        // rippleW stays above 0: smoothstep(0, 0, x) is undefined in GLSL and painted the whole sea pale on some drivers.
        coast: { beachPx: 3, beachSoft: 1.5, ink: 0.25, rippleW: 0.001 },
        look: {
            sandColor: [0.97, 0.88, 0.66],
            snowColor: [0.84, 0.92, 1],
            moteNecro: [0.55, 1, 0.45],
            moteElf: [1, 0.92, 0.6],
            necroGlowColor: [0.35, 0.7, 0.3],
            enchantColor: [0.78, 0.86, 0.5],
        },
        sand: {
            on: 1,
            shade: 1.7,
            dune: 0.2,
            duneShade: 0.22,
            duneLit: 3,
            duneW: 12,
            duneL: 60,
            wind: 0.45,
            mottle: 0.35,
            low: [0.78, 0.58, 0.36],
            high: [1.12, 1.07, 0.93],
        },
        steppe: { lo: 0.12, hi: 0.88, flat: 0.6, mottle: 0.28, shade: 2 },
        glow: { k: 1, px: 36, gamma: 1.4, coastRock: 0, seaTex: 0.15, hueMix: 0.8, hueChroma: 0.72, seaNoise: 0 },
        carpet: {
            mountSize: { core: 1.05, edge: 0.75 },
            sets: { mount: { rangeWeight: 0.4 }, hills: { density: 0 }, grass: { density: 0 } },
        },
    },
};

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function merge(base: Record<string, unknown>, over: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = { ...base };

    for (const [k, v] of Object.entries(over)) {
        const b = out[k];

        out[k] = isPlain(b) && isPlain(v) ? merge(b, v) : v;
    }

    return out;
}

// The tables are authored `as const` and read through their widened Loose shape.
const loose = <T>(v: unknown): T => v as T;

const tableCache = new WeakMap<object, unknown>();

// CPU-side table of a tone (carpet, stamp grade): base merged with the tone's overrides, memoised per override object.
export function atlasTable<K extends keyof AtlasTables>(tone: AtlasTone, key: K): AtlasTables[K] {
    const over = ATLAS_TONES[tone][key];

    if (!over) return loose<AtlasTables[K]>(ATLAS_BASE[key]);

    if (!tableCache.has(over)) tableCache.set(over, merge(ATLAS_BASE[key] as Record<string, unknown>, over as Record<string, unknown>));

    return tableCache.get(over) as AtlasTables[K];
}

export function atlasDefines(tone: AtlasTone = 'inkarnate'): string {
    const lines: string[] = [];

    const t = <K extends keyof AtlasTables>(key: K) => Object.entries(atlasTable(tone, key) as Record<string, number>);

    for (const [k, v] of t('relief')) lines.push(`#define RELIEF_${upper(k)} ${f(v)}`);

    for (const [k, v] of t('shadow')) lines.push(`#define SHADOW_${upper(k)} ${f(v)}`);

    for (const [k, v] of t('stampGrade')) lines.push(`#define STAMP_${upper(k)} ${f(v)}`);

    for (const [k, v] of t('stampSeat')) lines.push(`#define SEAT_${upper(k)} ${f(v)}`);

    for (const [k, v] of t('snowLine')) lines.push(`#define SNOW_LINE_${upper(k)} ${f(v)}`);

    for (const [k, v] of t('biomeMix')) lines.push(`#define BIOME_MIX_${upper(k)} ${f(v)}`);

    for (const [k, v] of t('shade')) lines.push(`#define SHADE_${upper(k)} ${f(v)}`);

    for (const [k, v] of t('clouds')) lines.push(`#define CLOUD_${upper(k)} ${f(v)}`);

    for (const [k, v] of t('fx')) lines.push(`#define FX_${upper(k)} ${f(v)}`);

    lines.push(`#define ATLAS_LIGHT ${vec(ATLAS_LIGHT)}`);

    for (const [k, v] of Object.entries(loose<Record<string, readonly number[]>>(atlasTable(tone, 'palette')))) lines.push(`#define PAL_${upper(k)} ${vec(v)}`);

    for (const [k, v] of t('seaGrade')) lines.push(`#define SEA_GRADE_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(loose<Record<string, number | readonly number[]>>(atlasTable(tone, 'coast')))) {
        const name = `COAST_${upper(k)}`;

        if (typeof v === 'number') lines.push(`#define ${name} ${f(v)}`);
        else lines.push(`#define ${name} float[${v.length}](${v.map(f).join(',')})`);
    }

    lines.push('#define WAVE_COLOR mix(PAL_SEA_SHALLOW,PAL_SNOW,.5)');

    for (const [k, v] of t('grade')) lines.push(`#define GRADE_${upper(k)} ${f(v)}`);

    const { color, ...glow } = atlasTable(tone, 'glow');

    for (const [k, v] of Object.entries(glow)) lines.push(`#define GLOW_${upper(k)} ${f(v)}`);

    // GLSL preprocessors take integers only, so the float K gets an integer switch.
    lines.push(`#define GLOW_ON ${glow.k > 0 ? 1 : 0}`);

    lines.push(`#define PAL_GLOW ${vec(color)}`);

    lines.push(`#define GLOW_LOGIT_K ${f(GLOW_LOGIT_K)}`);

    lines.push(`#define STAMP_HUE_SAT_LO ${f(STAMP_HUE.satLo)}`);

    lines.push(`#define STAMP_HUE_SAT_HI ${f(STAMP_HUE.satHi)}`);

    const look = atlasTable(tone, 'look');

    lines.push(`#define MOTES_ON ${look.motes > 0 ? 1 : 0}`);

    lines.push(`#define MOTE_CELL ${f(look.moteCell)}`);

    lines.push(`#define MOTE_PROB ${f(look.moteProb)}`);

    lines.push(`#define MOTE_R ${f(look.moteR)}`);

    lines.push(`#define MOTE_INK_ALPHA ${f(look.moteInk)}`);

    lines.push(`#define MOTE_NECRO ${vec(look.moteNecro)}`);

    lines.push(`#define MOTE_ELF ${vec(look.moteElf)}`);

    lines.push(`#define MOTE_INK ${vec(look.moteInkColor)}`);

    lines.push(`#define NECRO_GLOW_ON ${look.necroGlow > 0 ? 1 : 0}`);

    lines.push(`#define PAL_NECRO_GLOW ${vec(look.necroGlowColor)}`);

    lines.push(`#define ENCHANT_ON ${look.enchant > 0 ? 1 : 0}`);

    lines.push(`#define PAL_ENCHANT ${vec(look.enchantColor)}`);

    lines.push(`#define WEATHER_ON ${look.weather > 0 ? 1 : 0}`);

    lines.push(`#define WEATHER_STREAK_L ${f(look.streakLen)}`);

    lines.push(`#define WEATHER_INK_ALPHA ${f(look.inkWeather)}`);

    lines.push(`#define WEATHER_SAND_WIND ${f(look.sandWind)}`);

    lines.push(`#define WEATHER_SAND_SPEED ${f(look.sandSpeed)}`);

    lines.push(`#define WEATHER_SAND ${vec(look.sandColor)}`);

    lines.push(`#define WEATHER_SNOW ${vec(look.snowColor)}`);

    lines.push(`#define WEATHER_INK_SAND ${vec(look.sandInk)}`);

    lines.push(`#define WEATHER_INK_SNOW ${vec(look.snowInk)}`);

    const { on, low, high, ...sand } = atlasTable(tone, 'sand');

    lines.push(`#define SAND_ON ${on > 0 ? 1 : 0}`);

    for (const [k, v] of Object.entries(sand)) lines.push(`#define SAND_${upper(k)} ${f(v)}`);

    lines.push(`#define PAL_SAND_LOW ${vec(low)}`);

    lines.push(`#define PAL_SAND_HIGH ${vec(high)}`);

    for (const [k, v] of t('steppe')) lines.push(`#define STEPPE_${upper(k)} ${f(v)}`);

    return lines.join('\n');
}

// Swaps the inkarnate defines of a shader built at import time for another tone's; a shader without them would silently ignore the tone.
export function toneShader(src: string, tone: AtlasTone): string {
    if (tone === 'inkarnate') return src;

    const base = atlasDefines('inkarnate');

    if (!src.includes(base)) throw new Error('terrain: shader does not embed atlasDefines()');

    return src.split(base).join(atlasDefines(tone));
}

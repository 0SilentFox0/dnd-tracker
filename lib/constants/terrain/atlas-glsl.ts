import {
    ATLAS_LIGHT,
    atlasTable,
    type AtlasTables,
    GLOW_LOGIT_K,
    loose,
    STAMP_HUE,
} from './atlas';

import type { AtlasTone } from '@/types/terrain';

const f = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));

const upper = (s: string): string => s.replace(/([A-Z])/g, '_$1').toUpperCase();

const vec = (v: readonly number[]): string => `vec${v.length}(${v.map(f).join(',')})`;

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

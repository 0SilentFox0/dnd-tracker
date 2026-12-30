import { HUD_MARGIN_MAX, HUD_PADDING_MAX, marginSides } from './spacing';
import type { HudBlockSpec, HudMargin, HudPlace, HudStyle } from './types';

import { isRecord } from '@/lib/utils/common/records/is-record';

export const HUD_FRAMES = ['ornate', 'thin', 'none'] as const;
export const HUD_BG = [40, 50, 60, 70, 80, 90, 100] as const;
export const HUD_SCALES = [85, 100, 115, 130] as const;
export const HUD_FONTS = ['book', 'sans', 'narrow'] as const;
export const HUD_TEXTS = [90, 100, 110, 120] as const;
export const HUD_AVATARS = [80, 100, 125, 150] as const;

const VALUES: Record<keyof HudStyle, readonly unknown[]> = {
    frame: HUD_FRAMES,
    bg: HUD_BG,
    scale: HUD_SCALES,
    font: HUD_FONTS,
    text: HUD_TEXTS,
    avatar: HUD_AVATARS,
};

const DEFAULTS: Partial<Record<keyof HudStyle, unknown>> = {
    bg: 100,
    scale: 100,
    font: 'book',
    text: 100,
    avatar: 100,
};

const FRAMED: readonly string[] = ['frame', 'bg'];

const allows = (spec: HudBlockSpec, key: string, value: unknown) =>
    Object.hasOwn(VALUES, key) &&
    !(spec.style === 'scale' && FRAMED.includes(key)) &&
    !(key === 'avatar' && !spec.portrait) &&
    VALUES[key as keyof HudStyle].includes(value);

export const styleIssue = (
    spec: HudBlockSpec,
    s: HudStyle | undefined
): boolean =>
    Object.entries(s ?? {}).some(
        ([key, value]) => value !== undefined && !allows(spec, key, value)
    );

const isPx = (value: unknown, max: number): value is number =>
    Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;

function cleanMargin(raw: unknown): HudMargin | undefined {
    const sides = typeof raw === 'number' ? [raw] : raw;

    if (!Array.isArray(sides) || ![1, 4].includes(sides.length))
        return undefined;

    if (!sides.every((side) => isPx(side, HUD_MARGIN_MAX))) return undefined;

    if (sides.every((side) => side === sides[0])) return sides[0] || undefined;

    return [...marginSides(sides as HudMargin)];
}

function cleanStyle(spec: HudBlockSpec, raw: unknown): HudStyle | undefined {
    if (!isRecord(raw)) return undefined;

    const kept = Object.entries(raw).filter(
        ([key, value]) =>
            allows(spec, key, value) &&
            DEFAULTS[key as keyof HudStyle] !== value
    );

    return kept.length ? Object.fromEntries(kept) : undefined;
}

/** Drops bad fields and defaults */
export function cleanPlace(
    spec: HudBlockSpec,
    raw: Record<string, unknown>
): Pick<HudPlace, 'm' | 'p' | 's' | 'lock' | 'see'> {
    const m = cleanMargin(raw.m);

    const p = isPx(raw.p, HUD_PADDING_MAX) ? raw.p : 0;

    const s = cleanStyle(spec, raw.s);

    const see =
        spec.copy && !spec.required && (raw.see === 'dm' || raw.see === 'player')
            ? raw.see
            : undefined;

    return {
        ...(m !== undefined && { m }),
        ...(p > 0 && { p }),
        ...(s && { s }),
        ...(raw.lock === true && { lock: true as const }),
        ...(see && { see }),
    };
}

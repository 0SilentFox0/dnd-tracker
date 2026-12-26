import { dynamicTextRef, joinLines } from '@/lib/i18n/translate/text-ref';
import type { Translator } from '@/lib/i18n/translate/translator';
import type { Rounds } from '@/lib/utils/abilities/schema';
import {
    DURATION_SEGMENT_KEY,
    durationArgs,
} from '@/lib/utils/duration/format';
import type { LogLine, TextArg } from '@/types/text';

const SCALE_NAME_KEY = 'summary.scaleName';

type SegmentTranslator = (
    key: string,
    values?: Record<string, string | number>
) => string;

export type SegmentParam =
    | string
    | number
    | Segment
    | Segment[]
    | { join: string; items: Segment[] };

/** A param is undefined while the editor field behind it is empty. */
type SegmentParams = Record<string, SegmentParam | undefined>;

export interface Segment {
    key: string;
    params?: SegmentParams;
}

const MISSING = '?';

export interface AbilityFlowSummary {
    when: Segment[];
    if: Segment[];
    then: Segment[][];
    limits: Segment[];
}

export const flowSegments = (f: AbilityFlowSummary): Segment[] => [
    ...f.when,
    ...f.limits,
    ...f.then.flat(),
];

export const seg = (key: string, params?: SegmentParams): Segment =>
    params ? { key, params } : { key };

/** For forms: while a field is empty, its part may have nothing to describe. */
export function draftSegments(describe: () => Segment[]): Segment[] {
    try {
        return describe();
    } catch {
        return [seg('summary.text', { value: MISSING })];
    }
}

const DAMAGE_SEGMENT_KEYS = new Set([
    'summary.effects.dealDamage',
    'summary.effects.dot',
]);

export function segmentsDealDamage(segs: readonly Segment[]): boolean {
    const inParam = (p: SegmentParam = MISSING): boolean => {
        if (typeof p === 'string' || typeof p === 'number') return false;

        if (Array.isArray(p)) return segmentsDealDamage(p);

        if (isSegment(p)) return segmentsDealDamage([p]);

        return segmentsDealDamage(p.items);
    };

    return segs.some(
        (s) =>
            DAMAGE_SEGMENT_KEYS.has(s.key) ||
            Object.values(s.params ?? {}).some(inParam)
    );
}

/** A formula whose scale variables read as scale names; the plain string without them */
export function formulaParam(formula: string): SegmentParam {
    const parts = formula.split(/(\bscale_[a-z0-9_]+)/).filter(Boolean);

    if (!parts.some((part) => part.startsWith('scale_'))) return formula;

    return {
        join: '',
        items: parts.map((part) => {
            if (!part.startsWith('scale_'))
                return seg('summary.text', { value: part });

            const chance = part.endsWith('_chance');

            const name = seg(SCALE_NAME_KEY, {
                id: part.slice('scale_'.length, chance ? -7 : undefined),
            });

            return chance ? seg('summary.scaleChance', { scale: name }) : name;
        }),
    };
}

type ScaleNames = readonly { id: string; name: string; ready?: string }[];

/** Scale ids of ready segments as the campaign's names; applied on read, so cached summaries keep ids */
export function nameScales(
    list: readonly Segment[],
    scales: ScaleNames
): readonly Segment[] {
    if (!scales.length) return list;

    const named = (p: SegmentParam = MISSING): SegmentParam => {
        if (typeof p === 'string' || typeof p === 'number') return p;

        if (Array.isArray(p)) return p.map(one);

        if (isSegment(p)) return one(p);

        return { join: p.join, items: p.items.map(one) };
    };

    const one = (s: Segment): Segment => {
        if (!s.params) return s;

        const scale =
            s.key === SCALE_NAME_KEY &&
            scales.find((x) => x.id === s.params?.id);

        if (scale)
            return seg(s.key, { id: scale.name || scale.ready || scale.id });

        return seg(
            s.key,
            Object.fromEntries(
                Object.entries(s.params).map(([k, v]) => [k, named(v)])
            )
        );
    };

    return list.map(one);
}

export const durationSeg = (rounds: Rounds): Segment =>
    typeof rounds === 'number'
        ? seg(DURATION_SEGMENT_KEY, durationArgs(rounds))
        : seg('summary.durationFormula', {
              formula: formulaParam(rounds.formula),
          });

export const durationOf = (d?: { rounds: Rounds }): SegmentParam =>
    d ? durationSeg(d.rounds) : MISSING;

const isSegment = (p: SegmentParam): p is Segment =>
    typeof p === 'object' && !Array.isArray(p) && 'key' in p;

function renderParam(
    t: SegmentTranslator,
    p: SegmentParam = MISSING
): string | number {
    if (typeof p === 'string' || typeof p === 'number') return p;

    if (Array.isArray(p)) return joinSegments(t, p, ', ');

    if (isSegment(p)) return renderSegment(t, p);

    return joinSegments(t, p.items, p.join);
}

export function renderSegment(t: SegmentTranslator, s: Segment): string {
    if (!s.params) return t(s.key);

    return t(
        s.key,
        Object.fromEntries(
            Object.entries(s.params).map(([k, v]) => [k, renderParam(t, v)])
        )
    );
}

export function renderSegments(
    t: SegmentTranslator,
    list: readonly Segment[]
): string[] {
    return list.map((s) => renderSegment(t, s));
}

export function uniqueLines(lines: Segment[][]): Segment[][] {
    return [...new Map(lines.map((l) => [JSON.stringify(l), l])).values()];
}

export function joinSegments(
    t: SegmentTranslator,
    list: readonly Segment[],
    sep = ' · '
): string {
    return renderSegments(t, list).join(sep);
}

export function linesText(
    t: SegmentTranslator,
    lines: readonly (readonly Segment[])[]
): string[] {
    return lines.map((l) => joinSegments(t, l));
}

export const abilityRegistryOf =
    (t: Translator): SegmentTranslator =>
    (key, values) =>
        t(`abilityRegistry.${key}`, values);

const argOf = (p: SegmentParam = MISSING): TextArg => {
    if (typeof p === 'string' || typeof p === 'number') return p;

    if (Array.isArray(p)) return segmentsLine(p, ', ');

    if (isSegment(p)) return segmentRef(p);

    return segmentsLine(p.items, p.join);
};

const segmentRef = (s: Segment) =>
    dynamicTextRef(
        `abilityRegistry.${s.key}`,
        s.params &&
            Object.fromEntries(
                Object.entries(s.params).map(([k, v]) => [k, argOf(v)])
            )
    );

/** Battle-log counterpart of `joinSegments`: the translation happens at render time. */
export const segmentsLine = (list: readonly Segment[], sep = ' · '): LogLine =>
    list.length === 1
        ? segmentRef(list[0] as Segment)
        : joinLines(list.map(segmentRef), sep);

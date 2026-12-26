import type { Ability, Effect } from '@/lib/utils/battle/kit';
import {
    abilityColumnRefs,
    AMOUNT_KEYS,
    FLAT_KEYS,
    isScaleRef,
} from '@/lib/utils/systems-kit/abilities';
import { classPoolKey } from '@/lib/utils/systems-kit/items';
import { columnValueAt } from '@/systems/d20/rules/classes/column-value';
import type { ClassColumn } from '@/systems/d20/types/classes';

export interface ScaleContext {
    classId: string;
    level: number;
    columns: readonly ClassColumn[];
}

const CLASS_LEVEL_RE = /\bclass_level\b/g;

const HAS_CLASS_LEVEL = /\bclass_level\b/;

const cellAt = (ref: { scale: string }, ctx: ScaleContext) => {
    const column = ctx.columns.find((c) => c.key === ref.scale);

    return column ? columnValueAt(column, ctx.level) : null;
};

const numberAt = (ref: { scale: string }, ctx: ScaleContext): number => {
    const v = cellAt(ref, ctx);

    return typeof v === 'number' ? v : 0;
};

const amountAt = (ref: { scale: string }, ctx: ScaleContext): number | string =>
    cellAt(ref, ctx) ?? 0;

function withClassLevel<T>(value: T, level: number): T {
    if (Array.isArray(value))
        return value.map((v) => withClassLevel(v, level)) as T;

    if (!value || typeof value !== 'object') return value;

    return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [
            k,
            k === 'formula' && typeof v === 'string'
                ? v.replace(CLASS_LEVEL_RE, String(level))
                : withClassLevel(v, level),
        ])
    ) as T;
}

type CheckFields = {
    bonus?: unknown;
    atLeast?: unknown;
    success: Effect[];
    failure?: Effect[];
};

function scaleCheck<T extends object>(effect: T, ctx: ScaleContext): T {
    const { bonus, atLeast, success, failure } = effect as T & CheckFields;

    const branch = (list: Effect[]) => list.map((o) => scaleEffect(o, ctx));

    return {
        ...effect,
        ...(isScaleRef(bonus) && { bonus: numberAt(bonus, ctx) }),
        ...(isScaleRef(atLeast) && { atLeast: numberAt(atLeast, ctx) }),
        success: branch(success),
        ...(failure && { failure: branch(failure) }),
    };
}

function scaleEffect(e: Effect, ctx: ScaleContext): Effect {
    if (e.kind === 'randomOf')
        return {
            ...e,
            options: e.options.map((o) => scaleEffect(o, ctx) as typeof o),
        };

    if (e.kind === 'when')
        return {
            ...e,
            then: e.then.map((o) => scaleEffect(o, ctx) as typeof o),
            ...(e.else && {
                else: e.else.map((o) => scaleEffect(o, ctx) as typeof o),
            }),
        };

    if ((e as { kind: string }).kind === 'check') return scaleCheck(e, ctx);

    const out: Record<string, unknown> = { ...e };

    for (const k of FLAT_KEYS)
        if (isScaleRef(out[k]))
            out[k] = numberAt(out[k] as { scale: string }, ctx);

    for (const k of AMOUNT_KEYS)
        if (isScaleRef(out[k]))
            out[k] = amountAt(out[k] as { scale: string }, ctx);

    return out as Effect;
}

const needsClassScale = (a: Ability) =>
    abilityColumnRefs(a).length > 0 || HAS_CLASS_LEVEL.test(JSON.stringify(a));

export function applyClassScale(
    abilities: Ability[],
    ctx: ScaleContext
): Ability[] {
    return abilities.map((a) => {
        if (!needsClassScale(a)) return a;

        const l = a.limits;

        const uses = l?.perRest?.uses;

        const limits = l && {
            ...l,
            ...(l.perRest && {
                perRest: {
                    ...l.perRest,
                    uses: isScaleRef(uses)
                        ? numberAt(uses, ctx)
                        : l.perRest.uses,
                },
            }),
            ...(l.pool && {
                pool: { ...l.pool, key: classPoolKey(ctx.classId, l.pool.key) },
            }),
        };

        return withClassLevel(
            {
                ...a,
                effects: a.effects.map((e) => scaleEffect(e, ctx)),
                ...(limits && { limits }),
            },
            ctx.level
        );
    });
}

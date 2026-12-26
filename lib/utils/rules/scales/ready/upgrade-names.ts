import type { LegacyScaleNames } from './catalog';
import { takenOver } from './takeover';

import { isRecord } from '@/lib/utils/common/records/is-record';

type Node = Record<string, unknown>;

interface Ctx {
    names: LegacyScaleNames;
    scale: string;
    variable: RegExp;
}

/** Holds a formula: either the key itself or the plain strings of a summon scaling */
const inFormulas = (key: string) => key === 'formula' || key === 'scaling';

function renamed(node: Node, { names, scale }: Ctx): Node {
    if (node.kind === 'modifyStat' && node.stat === names.stat)
        return { ...node, stat: 'scale', scale };

    if (node.kind === names.change) {
        const { delta, ...rest } = node;

        return {
            ...rest,
            kind: 'changeScale',
            scale,
            op: 'add',
            amount: delta,
        };
    }

    const flag =
        node.kind === 'flag' && typeof node.flag === 'string'
            ? names.flags[node.flag]
            : undefined;

    if (flag)
        return {
            ...node,
            flag,
            scale,
            // a floor flag that named no number meant "not below zero"
            ...(flag === 'scaleFloor' && { value: node.value ?? 0 }),
        };

    if (node.event === names.trigger)
        return { ...node, event: 'checkResolved', scale };

    return node;
}

function walk(node: unknown, ctx: Ctx, formula: boolean): unknown {
    if (typeof node === 'string')
        return formula
            ? node.replace(ctx.variable, `scale_${ctx.scale}`)
            : node;

    if (Array.isArray(node)) {
        const next = node.map((item) => walk(item, ctx, formula));

        return next.some((item, i) => item !== node[i]) ? next : node;
    }

    if (!isRecord(node)) return node;

    const own = renamed(node, ctx);

    let out = own;

    for (const [key, value] of Object.entries(own)) {
        const next = walk(value, ctx, formula || inFormulas(key));

        if (next !== value) out = { ...out, [key]: next };
    }

    return out;
}

/** The stored names of a replaced module as the blocks of the scale; the same reference when nothing changes */
export const upgradeScaleNames = <T>(
    node: T,
    names: LegacyScaleNames,
    scale: string
): T =>
    walk(
        node,
        {
            names,
            scale,
            variable: new RegExp(`\\b${names.variable}\\b`, 'g'),
        },
        false
    ) as T;

/** What every reader of stored abilities and effects runs */
export const upgradeLegacyScales = <T>(node: T): T =>
    takenOver().reduce(
        (next, { names, scale }) => upgradeScaleNames(next, names, scale),
        node
    );

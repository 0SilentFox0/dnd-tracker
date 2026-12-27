import { isRecord } from '@/lib/utils/common/records/is-record';

export const FORMULA_KEYS = new Set(['formula', 'scaling', 'cast']);

const VARIABLE = /\bscale_([a-z0-9_]+)/g;

const CHANCE = '_chance';

type Rename = (id: string) => string;

// no scale id ends in `_chance`, so the suffix always means the chance variable
const variable = (name: string, to: Rename) =>
    name.endsWith(CHANCE)
        ? `scale_${to(name.slice(0, -CHANCE.length))}${CHANCE}`
        : `scale_${to(name)}`;

function walk(node: unknown, to: Rename, formula: boolean): unknown {
    if (typeof node === 'string')
        return formula
            ? node.replace(VARIABLE, (_, name: string) => variable(name, to))
            : node;

    if (Array.isArray(node))
        return node.map((item) => walk(item, to, formula));

    if (!isRecord(node)) return node;

    // a lone `{ scale }` is a column of a class table, not a campaign scale
    const alone = Object.keys(node).length === 1;

    return Object.fromEntries(
        Object.entries(node).map(([key, value]) => [
            key,
            key === 'scale' && !alone && typeof value === 'string'
                ? to(value)
                : walk(value, to, formula || FORMULA_KEYS.has(key)),
        ])
    );
}

/** A copy with every reference to a scale passed through `to`, in one pass */
export const mapScaleRefs = <T>(node: T, to: Rename): T =>
    walk(node, to, false) as T;

export const renameScale = <T>(node: T, from: string, to: string): T =>
    mapScaleRefs(node, (id) => (id === from ? to : id));

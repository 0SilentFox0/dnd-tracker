import { z } from 'zod';

import type { ErrorParams } from '@/lib/constants/api-errors';
import { issueParams } from '@/lib/i18n/translate/translate-issue';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { LimitKind, Range } from '@/lib/utils/rules/systems/limits';

/** A number of a row that the rule system bounds; `field` tells a stored one from a new one */
export interface LimitValue {
    kind: LimitKind;
    field: string;
    value: number;
    place?: Range;
    path?: (string | number)[];
}

export const limitValueOf = (
    kind: LimitKind,
    field: string,
    value: unknown,
    place?: Range,
    path?: (string | number)[]
): LimitValue[] =>
    typeof value === 'number' ? [{ kind, field, value, place, path }] : [];

const RANK_KEYS = new Set([
    'maxLevel',
    'maxSlotLevel',
    'allowOwnUpToLevel',
    'spellLevels',
]);

const ESCAPE_DC: Range = { min: 5, max: 30 };

const DC_PLACES: Readonly<Record<string, Range>> = {
    'save.dc': { min: 1, max: 30 },
    'endCheck.dc': { min: 1, max: 40 },
    'escape.dc': ESCAPE_DC,
    'regurgitate.dc': ESCAPE_DC,
};

/** Ranks, DCs and action prices anywhere inside abilities, spell mechanics or choices */
export function nestedLimitValues(
    node: unknown,
    parent = '',
    at: (string | number)[] = []
): LimitValue[] {
    if (Array.isArray(node))
        return node.flatMap((n, i) =>
            nestedLimitValues(n, parent, [...at, i])
        );

    if (!isRecord(node)) return [];

    return Object.entries(node).flatMap(([key, value]) => {
        const path = [...at, key];

        if (RANK_KEYS.has(key))
            return Array.isArray(value)
                ? value.flatMap((n, i) =>
                      limitValueOf('spellRank', key, n, undefined, [
                          ...path,
                          i,
                      ])
                  )
                : limitValueOf('spellRank', key, value, undefined, path);

        if (key === 'actionAmount')
            return limitValueOf('actionAmount', key, value, undefined, path);

        if (key === 'escapeDc')
            return limitValueOf('dc', key, value, ESCAPE_DC, path);

        const field = `${parent}.${key}`;

        if (DC_PLACES[field])
            return limitValueOf('dc', field, value, DC_PLACES[field], path);

        return nestedLimitValues(value, key, path);
    });
}

const limitIdOf = ({ kind, field, value }: LimitValue) =>
    `${kind}|${field}|${value}`;

/** A stored value outside the limits is saved back as it is */
export function changedLimitValues(values: LimitValue[], stored: LimitValue[]) {
    const kept = new Set(stored.map(limitIdOf));

    return values.filter((v) => !kept.has(limitIdOf(v)));
}

/** The issue a form shows for a number outside the range, shaped as the one of a request schema */
export function limitIssue(
    value: number,
    { min, max }: Range
): { message: string; params: ErrorParams } | undefined {
    const issue = z.number().min(min).max(max).safeParse(value).error?.issues[0];

    return (
        issue && {
            message: issue.message,
            params: issueParams(
                issue as { message: string; params?: ErrorParams }
            ),
        }
    );
}

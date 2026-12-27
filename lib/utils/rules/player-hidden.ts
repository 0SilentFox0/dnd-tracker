import type { Ruleset } from './schema';
import { ALL_SECTIONS } from './section-registry';
import { parseSection } from './sections';

import { isRecord } from '@/lib/utils/common/records/is-record';

const HIDDEN = Object.entries(ALL_SECTIONS)
    .filter(([, section]) => section.playerHidden)
    .map(([name]) => name);

/** Reads or changes one of the scales: by id, or by the formula variable of its number */
function mentions(node: unknown, ids: ReadonlySet<string>): boolean {
    if (typeof node === 'string')
        return [...node.matchAll(/\bscale_([a-z0-9_]+?)(?:_chance)?\b/g)].some(
            ([, id]) => ids.has(id)
        );

    if (Array.isArray(node)) return node.some((item) => mentions(item, ids));

    return (
        isRecord(node) &&
        Object.entries(node).some(
            ([key, value]) =>
                (key === 'scale' && ids.has(value as string)) ||
                mentions(value, ids)
        )
    );
}

const listOf = (section: unknown): unknown[] =>
    isRecord(section) && Array.isArray(section.list) ? section.list : [];

/**
 * A DM-only scale keeps what labels a number on screen (name, colour, bounds); what it does is cut, and so is every
 * mechanic and threshold effect that reads or changes it.
 */
function withoutHiddenScales(
    rules: Record<string, unknown>
): Record<string, unknown> {
    const scales = listOf(rules.scales).filter(isRecord);

    const hidden = new Set(
        scales.filter((s) => s.visibleTo === 'dm').map((s) => s.id as string)
    );

    if (hidden.size === 0) return rules;

    const shown = (threshold: unknown) =>
        isRecord(threshold) && Array.isArray(threshold.effects)
            ? {
                  ...threshold,
                  effects: threshold.effects.filter(
                      (e) => !mentions(e, hidden)
                  ),
              }
            : threshold;

    const veiled = scales.map((s) => {
        if (hidden.has(s.id as string)) {
            const { description: _description, ...rest } = s;

            return { ...rest, recovery: [], thresholds: [] };
        }

        return Array.isArray(s.thresholds)
            ? { ...s, thresholds: s.thresholds.map(shown) }
            : s;
    });

    const mechanics = rules.customMechanics;

    return {
        ...rules,
        scales: { ...(rules.scales as object), list: veiled },
        ...(isRecord(mechanics) && {
            customMechanics: {
                ...mechanics,
                list: listOf(mechanics).filter((m) => !mentions(m, hidden)),
            },
        }),
    };
}

export const stripPlayerHiddenRules = (rules: Ruleset): Ruleset =>
    withoutHiddenScales({
        ...rules,
        ...Object.fromEntries(
            HIDDEN.map((name) => [
                name,
                parseSection(ALL_SECTIONS[name], undefined),
            ])
        ),
    }) as Ruleset;

/** The same for the stored JSON, which may be partial or unreadable */
export const stripPlayerHiddenStored = <T>(raw: T): T =>
    isRecord(raw)
        ? (withoutHiddenScales(
              Object.fromEntries(
                  Object.entries(raw).filter(([name]) => !HIDDEN.includes(name))
              )
          ) as T)
        : raw;

import 'server-only';
import { ITEM_LIMITS } from '@/lib/constants/content/artifacts';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import {
    assertWithinSystemLimits,
    type LimitKind,
    limitOf,
    type Range,
} from '@/lib/utils/rules/systems/limits';

/** A number of a row that the rule system bounds; `field` tells a stored one from a new one */
export interface LimitValue {
    kind: LimitKind;
    field: string;
    value: number;
    place?: Range;
}

const valueOf = (
    kind: LimitKind,
    field: string,
    value: unknown,
    place?: Range
): LimitValue[] =>
    typeof value === 'number' ? [{ kind, field, value, place }] : [];

const RANK_KEYS = new Set([
    'maxLevel',
    'maxSlotLevel',
    'allowOwnUpToLevel',
    'spellLevels',
]);

const ESCAPE_DC: Range = { min: 5, max: 30 };

const SPELLCASTING_DC: Range = { min: 5, max: 30 };

const ZONE_DC: Range = { min: 1, max: 40 };

const ITEM_DC: Range = { min: ITEM_LIMITS.dc[0], max: ITEM_LIMITS.dc[1] };

const DC_PLACES: Readonly<Record<string, Range>> = {
    'save.dc': { min: 1, max: 30 },
    'endCheck.dc': { min: 1, max: 40 },
    'escape.dc': ESCAPE_DC,
    'regurgitate.dc': ESCAPE_DC,
};

/** Ranks, DCs and action prices anywhere inside abilities, spell mechanics or choices */
export function nestedLimitValues(node: unknown, parent = ''): LimitValue[] {
    if (Array.isArray(node))
        return node.flatMap((n) => nestedLimitValues(n, parent));

    if (!isRecord(node)) return [];

    return Object.entries(node).flatMap(([key, value]) => {
        if (RANK_KEYS.has(key))
            return [value].flat().flatMap((n) => valueOf('spellRank', key, n));

        if (key === 'actionAmount') return valueOf('actionAmount', key, value);

        if (key === 'escapeDc') return valueOf('dc', key, value, ESCAPE_DC);

        const field = `${parent}.${key}`;

        if (DC_PLACES[field])
            return valueOf('dc', field, value, DC_PLACES[field]);

        return nestedLimitValues(value, key);
    });
}

export function spellLimitValues(spell: object): LimitValue[] {
    const { level, casting, targeting, resolution, spellEffects } =
        spell as Record<string, unknown>;

    return [
        ...valueOf('spellRank', 'level', level),
        ...nestedLimitValues({ casting, targeting, resolution, spellEffects }),
    ];
}

export function unitLimitValues(unit: object): LimitValue[] {
    const { level, spellcasting } = unit as Record<string, unknown>;

    const block = isRecord(spellcasting) ? spellcasting : {};

    const grants = Array.isArray(block.spells) ? block.spells : [];

    return [
        ...valueOf('unitLevel', 'level', level),
        ...valueOf('dc', 'spellcasting.dc', block.dc, SPELLCASTING_DC),
        ...grants.filter(isRecord).flatMap((grant) => [
            ...valueOf('spellRank', 'castLevel', grant.castLevel),
            ...valueOf('dc', 'grant.dc', grant.dc, SPELLCASTING_DC),
        ]),
    ];
}

export function itemLimitValues(item: unknown): LimitValue[] {
    const spells =
        isRecord(item) && Array.isArray(item.spells) ? item.spells : [];

    return spells.filter(isRecord).flatMap((spell) => [
        ...valueOf('spellRank', 'castLevel', spell.castLevel),
        ...valueOf(
            'spellRank',
            'upcast.maxLevel',
            isRecord(spell.upcast) ? spell.upcast.maxLevel : undefined
        ),
        ...valueOf('dc', 'item.dc', spell.dc, ITEM_DC),
    ]);
}

export function zoneLimitValues(map: unknown): LimitValue[] {
    const zones =
        isRecord(map) && isRecord(map.spellZones)
            ? Object.values(map.spellZones)
            : [];

    return zones
        .filter(isRecord)
        .flatMap((zone) => valueOf('dc', 'zone.dc', zone.dc, ZONE_DC));
}

const limitIdOf = ({ kind, field, value }: LimitValue) =>
    `${kind}|${field}|${value}`;

/** A stored value outside the limits is saved back as it is */
export function changedLimitValues(values: LimitValue[], stored: LimitValue[]) {
    const kept = new Set(stored.map(limitIdOf));

    return values.filter((v) => !kept.has(limitIdOf(v)));
}

export function assertValuesWithinLimits(
    system: SystemSelection,
    values: LimitValue[],
    stored: LimitValue[] = []
): void {
    for (const { kind, value, place } of changedLimitValues(values, stored))
        assertWithinSystemLimits({ system }, kind, value, place);
}

export const assertEffectLimits = (
    system: SystemSelection,
    abilities: readonly object[] | undefined,
    existing: readonly object[] = []
): void =>
    assertValuesWithinLimits(
        system,
        nestedLimitValues(abilities),
        nestedLimitValues(existing)
    );

/** Price tables and the roll of the magic layers; the schema admits a tenth rank for every system */
export function assertMagicLayerLimits(
    system: SystemSelection,
    next: MagicLayersRules,
    stored: MagicLayersRules
): void {
    const { max } = limitOf({ system }, 'spellRank');

    const longest = Math.max(9, max);

    const tables = (l: MagicLayersRules) => [
        l.prices,
        l.healthPrices,
        l.charges.uses,
    ];

    const before = tables(stored);

    const tooLong = tables(next).some(
        (t, i) => t.length > longest && t.length !== before[i].length
    );

    const from = next.roll?.fromLevel;

    if (tooLong || (from && from > max && from !== stored.roll?.fromLevel))
        assertWithinSystemLimits(
            { system },
            'spellRank',
            tooLong ? longest + 1 : (from as number)
        );

    assertEffectLimits(
        system,
        next.roll?.onFail.effects,
        stored.roll?.onFail.effects
    );
}

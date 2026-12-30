import 'server-only';
import { ITEM_LIMITS } from '@/lib/constants/content/artifacts';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import { assertWithinSystemLimits } from '@/lib/utils/rules/systems/assert-limits';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import {
    limitOf,
    type Range,
} from '@/lib/utils/rules/systems/limits';
import {
    changedLimitValues,
    type LimitValue,
    limitValueOf,
    nestedLimitValues,
} from '@/lib/utils/rules/systems/nested-limits';

export { changedLimitValues, type LimitValue, nestedLimitValues };

const SPELLCASTING_DC: Range = { min: 5, max: 30 };

const ZONE_DC: Range = { min: 1, max: 40 };

const ITEM_DC: Range = { min: ITEM_LIMITS.dc[0], max: ITEM_LIMITS.dc[1] };

export function spellLimitValues(spell: object): LimitValue[] {
    const { level, casting, targeting, resolution, spellEffects } =
        spell as Record<string, unknown>;

    return [
        ...limitValueOf('spellRank', 'level', level),
        ...nestedLimitValues({ casting, targeting, resolution, spellEffects }),
    ];
}

export function unitLimitValues(unit: object): LimitValue[] {
    const { level, spellcasting } = unit as Record<string, unknown>;

    const block = isRecord(spellcasting) ? spellcasting : {};

    const grants = Array.isArray(block.spells) ? block.spells : [];

    return [
        ...limitValueOf('unitLevel', 'level', level),
        ...limitValueOf('dc', 'spellcasting.dc', block.dc, SPELLCASTING_DC),
        ...grants.filter(isRecord).flatMap((grant) => [
            ...limitValueOf('spellRank', 'castLevel', grant.castLevel),
            ...limitValueOf('dc', 'grant.dc', grant.dc, SPELLCASTING_DC),
        ]),
    ];
}

export function itemLimitValues(item: unknown): LimitValue[] {
    const spells =
        isRecord(item) && Array.isArray(item.spells) ? item.spells : [];

    return spells.filter(isRecord).flatMap((spell) => [
        ...limitValueOf('spellRank', 'castLevel', spell.castLevel),
        ...limitValueOf(
            'spellRank',
            'upcast.maxLevel',
            isRecord(spell.upcast) ? spell.upcast.maxLevel : undefined
        ),
        ...limitValueOf('dc', 'item.dc', spell.dc, ITEM_DC),
    ]);
}

export function zoneLimitValues(map: unknown): LimitValue[] {
    const zones =
        isRecord(map) && isRecord(map.spellZones)
            ? Object.values(map.spellZones)
            : [];

    return zones
        .filter(isRecord)
        .flatMap((zone) => limitValueOf('dc', 'zone.dc', zone.dc, ZONE_DC));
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

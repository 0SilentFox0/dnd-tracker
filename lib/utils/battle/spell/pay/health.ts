import { priceOf } from './price';
import { reserveResource } from './reserve';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { clamp } from '@/lib/utils/common/clamp';
import type {
    CastResourceChoice,
    RuleSystemMagicResource,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

/** HP a spend took: a price, not damage, so the totals of a cast leave it out */
export const healthSpent = (
    before: BattleParticipant,
    after: BattleParticipant
): number => before.combatStats.currentHp - after.combatStats.currentHp;

export function healthResource(layer: CastLayer): RuleSystemMagicResource {
    const cheapest = Math.min(
        ...layer.healthPrices.slice(0, Math.max(1, layer.top))
    );

    return reserveResource({
        layer,
        prefix: 'hp',
        unit: 'health',
        quote: (caster, choice, level) => {
            const need = priceOf(layer, choice, level).health;

            const have = caster.combatStats.currentHp;

            return { need, have, payable: have > need };
        },
        take: (caster, choice, level) => {
            const hp = caster.combatStats.currentHp;

            const next = clamp(
                hp - priceOf(layer, choice, level).health,
                Math.min(1, hp),
                hp
            );

            return {
                ...caster,
                combatStats: { ...caster.combatStats, currentHp: next },
            };
        },
        label: (_, { need }) =>
            textRef(
                layer.weight
                    ? 'battleWizards.spell.pay.healthWeighed'
                    : 'battleWizards.spell.pay.health',
                { cost: need }
            ),
        paid: (before, after) => {
            const spent = healthSpent(before, after);

            if (spent <= 0) return null;

            return layer.weight
                ? 'unknown'
                : layer.healthPrices.indexOf(spent) + 1 || 'unknown';
        },
        // Health cannot be burnt a second time by suppression: the spell weakens instead
        remaining: () => 0,
        hasAvailable: (caster) =>
            !!layer.weight || caster.combatStats.currentHp > cheapest,
    });
}

const paysHealth = (choice: CastResourceChoice | undefined): boolean =>
    !!choice?.slotKey?.startsWith('hp:');

/** Lets an explicit `hp:N` pay where the main resource would; health is never taken without it */
export function withHealth(
    resource: RuleSystemMagicResource,
    layer: CastLayer
): RuleSystemMagicResource {
    const health = healthResource(layer);

    const route = (
        caster: BattleParticipant,
        choice: CastResourceChoice
    ): [RuleSystemMagicResource, CastResourceChoice] => {
        if (paysHealth(choice)) return [health, choice];

        return [
            resource,
            resource.picksSlot(caster)
                ? choice
                : { ...choice, slotKey: undefined },
        ];
    };

    return {
        ...resource,
        picksSlot: () => true,
        canCast: (caster, choice) => {
            const [by, asked] = route(caster, choice);

            return by.canCast(caster, asked);
        },
        spend: (caster, choice) => {
            const [by, asked] = route(caster, choice);

            return by.spend(caster, asked);
        },
        options: (caster, choice) => [
            ...(resource.options?.(caster, choice) ?? []),
            ...(health.options?.(caster, { ...choice, slotKey: undefined }) ??
                []),
        ],
        paidLevel: (before, after, choice) => {
            if (paysHealth(choice))
                return health.paidLevel?.(before, after, choice) ?? null;

            return (
                resource.paidLevel?.(before, after, choice) ??
                (choice ? null : (health.paidLevel?.(before, after) ?? null))
            );
        },
        hasAvailable: (caster) =>
            resource.hasAvailable(caster) || health.hasAvailable(caster),
    };
}

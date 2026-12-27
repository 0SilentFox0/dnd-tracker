import { usePool as spellUsePool } from './build';
import { useKey as spellUseKey } from './keys';
import { takeFromPool, usedOf } from './pool-use';
import { reserveResource } from './reserve';

import { textRef } from '@/lib/i18n/translate/text-ref';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type {
    CastResourceChoice,
    RuleSystemMagicResource,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

const USE_PREFIX = spellUseKey('');

export function chargesResource(
    layer: CastLayer,
    rules: MagicLayersRules
): RuleSystemMagicResource {
    const maxUses = Math.max(0, ...rules.charges.uses);

    // A pool exists only from the first spend on; its size follows the level of the spell
    const poolOf = (p: BattleParticipant, choice: CastResourceChoice) =>
        p.battleData.pools?.[spellUseKey(choice.spellId ?? '')] ??
        spellUsePool(rules, choice.level);

    const leftOf = (p: BattleParticipant, spellId: string) => {
        const key = spellUseKey(spellId);

        const pool = p.battleData.pools?.[key];

        return pool ? Math.max(0, pool.max - usedOf(p, key)) : maxUses;
    };

    const totalLeft = (p: BattleParticipant) => {
        const spent = Object.keys(p.battleData.pools ?? {}).flatMap((key) =>
            key.startsWith(USE_PREFIX) ? [key.slice(USE_PREFIX.length)] : []
        );

        const ids = new Set([
            ...p.spellcasting.knownSpells,
            ...(p.spellcasting.slotSpells ?? []),
            ...spent,
        ]);

        return [...ids].reduce((sum, id) => sum + leftOf(p, id), 0);
    };

    return reserveResource({
        // A charge is per spell, so a higher level would come free
        layer: { ...layer, raise: false },
        prefix: 'pay',
        unit: 'charge',
        quote: (caster, choice) => {
            const have = choice.spellId
                ? Math.max(
                      0,
                      poolOf(caster, choice).max -
                          usedOf(caster, spellUseKey(choice.spellId))
                  )
                : 0;

            return { need: 1, have, payable: have >= 1 };
        },
        take: (caster, choice) =>
            choice.spellId
                ? takeFromPool(
                      caster,
                      spellUseKey(choice.spellId),
                      1,
                      poolOf(caster, choice)
                  )
                : caster,
        label: (_, { have }) =>
            textRef('battleWizards.spell.pay.charge', { left: have }),
        probe: (_, level) => (rules.charges.uses[level - 1] ?? 0) > 0,
        paid: (before, after) =>
            Object.keys(after.battleData.pools ?? {}).some(
                (key) =>
                    key.startsWith(USE_PREFIX) &&
                    usedOf(after, key) > usedOf(before, key)
            )
                ? 'unknown'
                : null,
        remaining: totalLeft,
        hasAvailable: (caster) => totalLeft(caster) > 0,
    });
}

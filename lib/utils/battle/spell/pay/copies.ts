import { copyKey } from './keys';
import { takeFromPool, usedOf } from './pool-use';
import { reserveResource } from './reserve';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { poolLeft } from '@/lib/utils/abilities/engine/core/run/usage';
import type {
    CastResourceChoice,
    RuleSystemMagicResource,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

const COPY_PREFIX = copyKey(0, '').slice(0, -'0:'.length);

const copyPools = (p: BattleParticipant) =>
    Object.keys(p.battleData.pools ?? {}).flatMap((key) =>
        key.startsWith(COPY_PREFIX)
            ? [
                  {
                      key,
                      level: Number(key.slice(COPY_PREFIX.length).split(':')[0]),
                      left: poolLeft(p, key) ?? 0,
                  },
              ]
            : []
    );

const copiesLeft = (p: BattleParticipant) =>
    copyPools(p).reduce((sum, c) => sum + c.left, 0);

const keyOf = (choice: CastResourceChoice, level: number) =>
    choice.spellId ? copyKey(level, choice.spellId) : undefined;

export function copiesResource(layer: CastLayer): RuleSystemMagicResource {
    return reserveResource({
        layer,
        prefix: 'pay',
        unit: 'copy',
        quote: (caster, choice, level) => {
            const key = keyOf(choice, level);

            const have = (key && poolLeft(caster, key)) || 0;

            return { need: 1, have, payable: have >= 1 };
        },
        take: (caster, choice, level) => {
            const key = keyOf(choice, level);

            return key ? takeFromPool(caster, key, 1) : caster;
        },
        label: (level, { have }) =>
            textRef('battleWizards.spell.pay.copy', { level, left: have }),
        probe: (caster, level) =>
            copyPools(caster).some((c) => c.level === level && c.left > 0),
        paid: (before, after) =>
            copyPools(after).find(
                (c) => usedOf(after, c.key) > usedOf(before, c.key)
            )?.level ?? null,
        remaining: copiesLeft,
        hasAvailable: (caster) => copiesLeft(caster) > 0,
    });
}

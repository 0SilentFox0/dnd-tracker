import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { dealResistedDamage } from '@/lib/utils/battle/damage/resisted-ability-damage';
import {
    legacyRules,
    unit,
} from '@/systems/wfrp/rules/combat/resolve-attack/__tests__/fixtures';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const lashBack = resolved({
    trigger: { event: 'damageTaken', role: 'target' },
    effects: [{ kind: 'dealDamage', amount: 1, target: 'eventActor' }],
});

const holding = (
    p: BattleParticipant,
    abilities: BattleParticipant['battleData']['resolvedAbilities']
): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, resolvedAbilities: abilities },
});

describe('damage from Corrosive Blood', () => {
    it('is answered once, and the answer to the answer is not', () => {
        const bearer = holding(unit('t', ParticipantSide.ENEMY, 1), [
            trait([{ kind: 'wfrpCreature', trait: 'corrosiveBlood' }], {
                key: 'c',
            }),
        ]);

        const foe = holding(unit('a'), [lashBack]);

        const r = dealResistedDamage(
            [bearer, foe],
            't',
            5,
            'physical',
            {
                rules: legacyRules,
                round: 1,
                map: { cols: 10, rows: 10, background: null, opacity: 0.3 },
                rng: () => 0.9,
            }
        );

        const usage = r!.participants.find((p) => p.basicInfo.id === 'a')!
            .battleData.abilityUsage?.[lashBack.key]?.battle;

        expect(usage).toBe(1);
    });
});

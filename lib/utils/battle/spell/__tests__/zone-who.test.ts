import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { fireTrigger } from '@/lib/utils/battle/spell/zones/fire';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const foe = (creatureType: string): BattleParticipant => {
    const p = makeParticipant({
        id: 'foe',
        side: ParticipantSide.ENEMY,
        hp: 30,
        maxHp: 30,
    });

    return { ...p, abilities: { ...p.abilities, creatureType } };
};

const src = {
    casterId: 'c',
    spellId: 's',
    spellName: 'Mist',
    side: 'all' as const,
    hitKey: 'z',
};

const hit = (who: ZoneTrigger['who'], target: BattleParticipant) => {
    const trigger: ZoneTrigger = {
        who,
        effects: [
            { kind: 'dealDamage', amount: 7, damageType: 'fire', target: 'eventTarget' },
        ],
    };

    const out = fireTrigger(
        [makeParticipant({ id: 'c' }), target],
        src,
        trigger,
        'onTurnStart',
        'foe',
        { round: 1, rng: () => 0.5, rules: DEFAULT_RULES }
    );

    return out.participants.find((p) => p.basicInfo.id === 'foe')?.combatStats
        .currentHp;
};

describe('zone trigger who filter', () => {
    it('no filter fires as before', () => {
        expect(hit(undefined, foe('Humanoid'))).toBe(23);
    });

    it('exceptTags spares a matching creature', () => {
        expect(hit({ exceptTags: ['Undead'] }, foe('Undead'))).toBe(30);
        expect(hit({ exceptTags: ['Undead'] }, foe('Humanoid'))).toBe(23);
    });

    it('tags fires only on a matching creature', () => {
        expect(hit({ tags: ['Undead'] }, foe('Undead'))).toBe(23);
        expect(hit({ tags: ['Undead'] }, foe('Humanoid'))).toBe(30);
    });
});

import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import { caster as wfrpCaster } from '@/systems/wfrp/rules/magic/__tests__/fixtures';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const map: BattleMapConfig = {
    cols: 40,
    rows: 10,
    background: null,
    opacity: 0.3,
};

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 5 } },
});

const spell = (id: string, effects: unknown[], targeting: unknown) =>
    ({
        id,
        name: id,
        level: 1,
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            targeting,
            resolution: { kind: 'auto' },
            effects,
            raceModifiers: [],
            casting: { magic: { cn: 2, kind: 'arcane', overcast: null } },
        } as unknown as SpellDefinition,
    }) satisfies CastableSpell;

const gift = spell(
    'gift',
    [{ kind: 'grantSpell', maxLevel: 9, duration: { rounds: 50 } }],
    { kind: 'self' }
);

const bolt = spell(
    'bolt',
    [{ kind: 'dealDamage', amount: 7, damageType: 'fire' }],
    { kind: 'enemy' }
);

const foe = at(
    makeParticipant({
        id: 'f',
        side: ParticipantSide.ENEMY,
        hp: 200,
        maxHp: 200,
    }),
    3
);

const base = {
    rules: WFRP_RULES,
    currentRound: 1,
    battleId: 'b',
    diceRolls: [],
    rng: () => 0.4,
    map,
};

describe('a granted spell in a percentile system', () => {
    it('is borrowed with Fickle Gift and then cast from the grant', () => {
        const c = at(wfrpCaster(), 0);

        const borrowed = castSpell({
            ...base,
            caster: c,
            spell: gift,
            targetIds: [],
            allParticipants: [c, foe],
            pickedSpell: { id: 'bolt', name: 'bolt', level: 1 },
            castTest: { roll: 30 },
        });

        const holder = borrowed.allParticipantsUpdated.find(
            (p) => p.basicInfo.id === 'c'
        ) as BattleParticipant;

        const grant = holder.spellcasting.grants?.find(
            (g) => g.spellId === 'bolt'
        );

        expect(grant).toBeDefined();
        expect(holder.spellcasting.knownSpells).not.toContain('bolt');

        const cast = castSpell({
            ...base,
            caster: holder,
            spell: bolt,
            targetIds: ['f'],
            allParticipants: [holder, foe],
            grant,
            castTest: { roll: 30 },
        });

        const hit = cast.allParticipantsUpdated.find(
            (p) => p.basicInfo.id === 'f'
        );

        expect(hit?.combatStats.currentHp).toBeLessThan(200);
    });
});

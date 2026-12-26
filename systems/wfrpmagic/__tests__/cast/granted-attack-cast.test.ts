import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { syncGrantedAttacks } from '@/lib/utils/battle/participant/sources/granted-attacks';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import { caster as wfrpCaster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const map = { cols: 40, rows: 10, background: null, opacity: 0.3 };

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 5 } },
});

const spell = (): CastableSpell => ({
    id: 'sp',
    name: 'Fang Gift',
    level: 1,
    groupId: null,
    definition: {
        dice: 0,
        cost: 'action',
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        effects: [
            {
                kind: 'grantAbility',
                target: 'self',
                duration: { rounds: 3 },
                ability: {
                    id: 'fang',
                    name: 'Fang',
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'wfrpAttack',
                            attack: 'melee',
                            damage: 3,
                            magical: true,
                        },
                    ],
                },
            },
        ],
        raceModifiers: [],
        casting: { magic: { cn: 2, kind: 'arcane', overcast: null } },
    } as unknown as SpellDefinition,
});

const cast = (rules: Parameters<typeof castSpell>[0]['rules']) => {
    const caster = at(wfrpCaster(), 0);

    const foe = at(makeParticipant({ id: 'f', side: ParticipantSide.ENEMY }), 1);

    const ps = castSpell({
        rules,
        caster,
        spell: spell(),
        targetIds: [],
        allParticipants: [caster, foe],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0.4,
        map,
        castTest: { roll: 30 },
    }).allParticipantsUpdated as BattleParticipant[];

    return ps.find((p) => p.basicInfo.id === caster.basicInfo.id) as BattleParticipant;
};

describe('a granted wfrpAttack', () => {
    it('appears in the holder attacks and disappears with the effect', () => {
        const holder = cast(WFRP_RULES);

        const granted = holder.battleData.attacks.filter((a) =>
            a.id?.startsWith('granted:')
        );

        expect(granted).toHaveLength(1);
        expect(ATTACK_SLOT.read(granted[0].system)?.magical).toBe(true);
        expect(granted[0].damageBonus).toBe(3);

        const expired = syncGrantedAttacks({
            ...holder,
            battleData: { ...holder.battleData, activeEffects: [] },
        });

        expect(
            expired.battleData.attacks.some((a) => a.id?.startsWith('granted:'))
        ).toBe(false);
    });
});

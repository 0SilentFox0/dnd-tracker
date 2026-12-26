import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { attackDamageModifier } from '@/lib/utils/battle/attack/ability';
import { calculateAttackBonus } from '@/lib/utils/battle/attack/bonus';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/sources/from-unit';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { unitCardModel } from '@/lib/utils/units/view/card-model';
import type { Unit } from '@/types/content/units';

const row = (over: Record<string, unknown>) =>
    ({
        id: 'u1',
        campaignId: 'c1',
        name: 'Mossback',
        raceId: null,
        level: 3,
        strength: 14,
        dexterity: 18,
        constitution: 10,
        intelligence: 6,
        wisdom: 10,
        charisma: 6,
        armorClass: 13,
        initiative: 2,
        speed: 30,
        gridSize: 1,
        maxHp: 20,
        proficiencyBonus: 3,
        minTargets: 1,
        maxTargets: 1,
        immunities: [],
        knownSpells: [],
        abilities: [],
        saveProficiencies: [],
        legendaryActions: 0,
        legendaryResistances: 0,
        avatar: null,
        cr: null,
        attacks: [
            { name: 'Slam', type: 'melee' },
            { name: 'Sling', type: 'ranged', range: '30/120' },
            { name: 'Knife', type: 'melee', traits: ['finesse'] },
            { name: 'Charm', type: 'melee', attackBonus: 2 },
            { name: 'Old bow', range: '80/320' },
            { name: 'Old club', range: '5 ft.' },
        ].map((a) => ({
            attackBonus: 0,
            damageDice: '1d6',
            damageType: 'slashing',
            ...a,
        })),
        ...over,
    }) as unknown as Unit & UnitFromPrisma;

const totals = (toHit: number, mod: number) => ({
    toHit,
    damage: `1d6${mod > 0 ? '+' : ''}${mod || ''}`,
});

async function inBattle(unit: UnitFromPrisma) {
    const p = await createBattleParticipantFromUnit(
        unit,
        'b1',
        ParticipantSide.ENEMY,
        1,
        {},
        DEFAULT_RULES
    );

    return p.battleData.attacks.map((a) =>
        totals(
            calculateAttackBonus(p, a, DEFAULT_RULES),
            attackDamageModifier(p, a, DEFAULT_RULES)
        )
    );
}

const onCard = (unit: Unit) =>
    unitCardModel(unit, ruleSystemOf(DEFAULT_RULES)).actions.map(
        ({ toHit, damage }) => ({ toHit, damage })
    );

describe('the hit bonus on a unit card', () => {
    it('is the total the battle rolls with, not the stored extra', async () => {
        const unit = row({});

        expect(onCard(unit).map((a) => a.toHit)).toEqual([5, 7, 5, 7, 7, 5]);
        expect(onCard(unit)).toEqual(await inBattle(unit));
    });

    it('counts finesse of a statblock monster as the battle does', async () => {
        const unit = row({ cr: 5 });

        expect(onCard(unit)[2]).toEqual({ toHit: 7, damage: '1d6+4' });
        expect(onCard(unit)).toEqual(await inBattle(unit));
    });

    it('an attack stored without a type is ranged by its range, as in battle', () => {
        expect(
            unitCardModel(row({}), ruleSystemOf(DEFAULT_RULES)).actions.map(
                (a) => a.kind
            )
        ).toEqual(['melee', 'ranged', 'melee', 'melee', 'ranged', 'melee']);
    });
});

import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import {
    AttackType,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { computeHitDamage } from '@/lib/utils/battle/attack/process/hit/compute';
import { computeDamageBreakdown } from '@/lib/utils/battle/damage';
import { averageAttackDamage } from '@/lib/utils/battle/damage/average';
import { scaleDamage } from '@/lib/utils/battle/damage/scale';
import { rowLines } from '@/lib/utils/battle/log/__tests__/event-text';
import { computeSpellPower } from '@/lib/utils/battle/spell/numbers/power';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { heroDamageScale } from '@/systems/heroscaling/rules/damage-scale';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

function hero(
    abilities: Partial<BattleParticipant['abilities']>
): BattleParticipant {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            sourceType: ParticipantSourceType.CHARACTER,
        },
        abilities: { ...p.abilities, ...abilities },
    };
}

const warrior = {
    meleeMultiplier: 1.2,
    rangedMultiplier: 0.8,
    magicMultiplier: 0.6,
    archetypeName: 'Воїн',
};

const DND5E: Ruleset = { ...DEFAULT_RULES, system: { key: 'dnd5e' } };

const sword: BattleAttack = {
    id: 's',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '1d8+2',
    damageType: 'slashing',
};

const mock = createMockParticipant();

const target = createMockParticipant({
    basicInfo: { ...mock.basicInfo, id: 't1', side: ParticipantSide.ENEMY },
});

const breakdown = (
    attacker: BattleParticipant,
    attack: BattleAttack = sword,
    rules: Ruleset = DEFAULT_RULES
) =>
    computeDamageBreakdown({
        rules,
        attacker,
        target,
        attack,
        damageRolls: [5],
        allParticipants: [attacker, target],
    });

const hit = (attacker: BattleParticipant, rules: Ruleset = DEFAULT_RULES) =>
    computeHitDamage({
        rules,
        attacker,
        target,
        attack: sword,
        damageRolls: [5],
        allParticipants: [attacker, target],
        attackRoll: { isCritical: false },
        currentRound: 1,
    });

const spell = (caster: BattleParticipant, rules: Ruleset = DEFAULT_RULES) =>
    computeSpellPower({
        caster,
        rules,
        groupId: null,
        rolls: [4, 4],
        participants: [caster],
    });

describe('hero archetype damage', () => {
    it('melee and ranged use archetype percents with a labelled line', () => {
        const melee = scaleDamage(
            DEFAULT_RULES,
            hero(warrior),
            10,
            AttackType.MELEE
        );

        expect(melee).toMatchObject({
            damage: 12,
            multiplier: 1.2,
            log: {
                step: {
                    label: { message: 'heroScalingLog.archetype' },
                    side: 'attacker',
                    kind: 'multiplier',
                    value: 1.2,
                    after: 12,
                },
            },
        });
        expect(melee.log && rowLines([melee.log.row])).toEqual([
            'Архетип: Воїн ×1.2 → 12',
        ]);
        expect(
            scaleDamage(DEFAULT_RULES, hero(warrior), 10, AttackType.RANGED)
                .damage
        ).toBe(8);
    });

    it('the archetype key names the line in the reader language', () => {
        expect(
            heroDamageScale(
                hero({ ...warrior, archetypeKey: 'mage' }),
                10,
                'magic'
            )
        ).toMatchObject({
            damage: 6,
            label: { message: 'heroScalingLog.archetypeOf.mage' },
        });
    });

    it('units are not scaled', () => {
        const unit = hero(warrior);

        unit.basicInfo.sourceType = ParticipantSourceType.UNIT;

        expect(heroDamageScale(unit, 10, AttackType.MELEE)).toBeNull();
        expect(
            scaleDamage(DEFAULT_RULES, unit, 10, AttackType.MELEE)
        ).toEqual({ damage: 10, multiplier: 1 });
    });

    it('a multiplier out of bounds is clamped, a broken one is ignored', () => {
        const scaled = (meleeMultiplier: number) =>
            heroDamageScale(hero({ meleeMultiplier }), 10, AttackType.MELEE);

        expect(scaled(9)?.damage).toBe(30);
        expect(scaled(0)?.damage).toBe(1);
        expect(scaled(Number.NaN)).toBeNull();
    });

    it('old battle snapshots without archetypeName still work', () => {
        const r = scaleDamage(
            DEFAULT_RULES,
            hero({ meleeMultiplier: 1.5, rangedMultiplier: undefined }),
            10,
            AttackType.MELEE
        );

        expect(r.damage).toBe(15);
        expect(r.log && rowLines([r.log.row])).toEqual(['Архетип ×1.5 → 15']);
    });

    it('a level 5 hero of HOMM: 21 of a sword become 25 for a warrior in the preview, the hit and the average', () => {
        const plain = hero({ level: 5 });

        const fighter = hero({ level: 5, ...warrior });

        expect(breakdown(plain).finalDamage).toBe(21);
        expect(breakdown(fighter).finalDamage).toBe(25);
        expect(rowLines(breakdown(fighter).breakdown)).toContain(
            'Архетип: Воїн ×1.2 → 25'
        );
        expect(hit(plain).physicalDamage).toBe(21);
        expect(hit(fighter).physicalDamage).toBe(25);

        const average = (p: BattleParticipant) =>
            averageAttackDamage(p, sword, DEFAULT_RULES, [p]);

        expect(average(fighter)).toMatchObject({
            total: Math.floor(average(plain).total * 1.2),
            multiplier: 1.2,
        });
    });

    it('dnd5e has no scale: multipliers stored in a snapshot change nothing', () => {
        expect(ruleSystemOf(DND5E).combat.damageScale).toBeUndefined();

        const plain = hero({ level: 5 });

        const fighter = hero({ level: 5, ...warrior });

        expect(breakdown(fighter, sword, DND5E)).toEqual(
            breakdown(plain, sword, DND5E)
        );
        expect(hit(fighter, DND5E).physicalDamage).toBe(
            hit(plain, DND5E).physicalDamage
        );
        expect(averageAttackDamage(fighter, sword, DND5E, [fighter])).toEqual(
            averageAttackDamage(plain, sword, DND5E, [plain])
        );
        expect(spell(fighter, DND5E)).toEqual(spell(plain, DND5E));
    });

    it('spell damage scales by magic multiplier, healing does not', () => {
        const caster = hero({ magicMultiplier: 1.25, archetypeName: 'Маг' });

        const power = spell(caster);

        expect(power.damage).toBe(10);
        expect(power.heal).toBe(8);
        expect(rowLines(power.breakdown)).toContain('Архетип: Маг ×1.25 → 10');
    });

    it('battle participant takes percents from the archetype, ignoring manual DM values', async () => {
        const character = {
            id: 'ch1',
            campaignId: 'c1',
            name: 'Герой',
            race: 'Людина',
            class: 'Воїн',
            level: 5,
            strength: 10,
            dexterity: 10,
            constitution: 10,
            intelligence: 10,
            wisdom: 10,
            charisma: 10,
            armorClass: 12,
            speed: 30,
            initiative: 0,
            morale: 0,
            controlledBy: 'u1',
            immunities: [],
            knownSpells: [],
            equipment: {},
            skillTreeProgress: {},
            personalSkillId: null,
            archetype: 'ranger',
            meleeMultiplier: 3,
        };

        const context = {
            rules: DEFAULT_RULES,
            ext: {},
            spells: [],
            allSkills: [],
            racesByName: {
                Людина: {
                    id: 'r',
                    campaignId: 'c1',
                    name: 'Людина',
                    icon: null,
                    color: null,
                    availableSkills: [],
                    disabledSkills: [],
                    spellSlotProgression: [],
                    passiveAbility: null,
                    abilities: [],
                },
            },
            campaign: { maxLevel: 20 },
            skillsById: {},
            artifactsById: {},
        } as never;

        const p = await createBattleParticipantFromCharacter(
            character as never,
            'b1',
            ParticipantSide.ALLY,
            undefined,
            context
        );

        expect(p.abilities.meleeMultiplier).toBe(0.7);
        expect(p.abilities.rangedMultiplier).toBe(1.3);
        expect(p.abilities.magicMultiplier).toBe(0.7);
        expect(p.abilities.archetypeKey).toBe('ranger');
    });
});

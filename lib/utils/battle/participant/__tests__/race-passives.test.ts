import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { seq } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    collectModifiers,
    statWithModifiers,
} from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { applyResistance, hasImmunity } from '@/lib/utils/battle/resistance';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    HEROES,
    packAbilities,
} from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import { effectiveMorale } from '@/systems/morale/rules/effective-morale';
import type { BattleParticipant } from '@/types/battle';

const ABILITY_KEYS = [
    'strength',
    'dexterity',
    'constitution',
    'intelligence',
    'wisdom',
    'charisma',
] as const;

const RACE_STATS: Record<
    string,
    Partial<Record<(typeof ABILITY_KEYS)[number], number>>
> = {
    humans: { strength: 2, charisma: 1 },
    demons: { strength: 2, charisma: 1 },
    elves: { dexterity: 2, wisdom: 1 },
    necromancers: { intelligence: 2, constitution: 1 },
    mages: { intelligence: 2, wisdom: 1 },
    'dark-elves': { dexterity: 2, charisma: 1 },
    dwarves: { constitution: 2, strength: 1 },
    orcs: { strength: 2, constitution: 1 },
};

function raceRow(key: string | null) {
    const race = key === null ? null : HEROES.bySlug('races', key);

    return {
        id: `race-${key}`,
        campaignId: 'c1',
        name: String(race?.name ?? 'Без раси'),
        icon: null,
        color: null,
        availableSkills: [],
        disabledSkills: [],
        spellSlotProgression: [],
        passiveAbility: race?.passiveAbility ?? null,
        abilities: key === null ? [] : packAbilities('races', key),
    };
}

function character(raceName: string, morale = 0) {
    return {
        id: 'ch1',
        campaignId: 'c1',
        name: 'Герой',
        race: raceName,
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
        characteristics: { ext: { morale: { value: morale } } },
        controlledBy: 'u1',
        immunities: [],
        knownSpells: [],
        equipment: {},
        skillTreeProgress: {},
        personalSkillId: null,
    };
}

const context = (race: ReturnType<typeof raceRow>) =>
    ({
        rules: DEFAULT_RULES,
        ext: {},
        spells: [],
        allSkills: [],
        racesByName: { [race.name]: race },
        campaign: { maxLevel: 20 },
        skillsById: {},
        artifactsById: {},
    }) as never;

async function build(
    raceKey: string | null,
    morale = 0
): Promise<BattleParticipant> {
    const race = raceRow(raceKey);

    return createBattleParticipantFromCharacter(
        character(race.name, morale) as never,
        'b1',
        ParticipantSide.ALLY,
        undefined,
        context(race)
    );
}

describe('race innate passives reach the battle participant', () => {
    it('spell save DC and attack bonus use the baked score (mages +2 INT: 10 → 12)', async () => {
        const race = raceRow('mages');

        const p = await createBattleParticipantFromCharacter(
            {
                ...character(race.name),
                spellcastingAbility: 'intelligence',
            } as never,
            'b1',
            ParticipantSide.ALLY,
            undefined,
            context(race)
        );

        expect(p.abilities.modifiers.intelligence).toBe(1);
        expect(p.spellcasting).toMatchObject({
            spellSaveDC: 8 + 3 + 1,
            spellAttackBonus: 3 + 1,
        });
    });

    it('stat bonuses are baked into the participant abilities', async () => {
        for (const { slug } of HEROES.rows('races')) {
            const base = await build(null);

            const p = await build(slug);

            for (const key of ABILITY_KEYS) {
                expect(
                    p.abilities[key] - base.abilities[key],
                    `${slug} ${key}`
                ).toBe(RACE_STATS[slug][key] ?? 0);
            }

            expect(
                p.battleData.resolvedAbilities?.some(
                    (a) => a.id === `${slug}-stats`
                ),
                slug
            ).toBe(true);
        }
    });

    it('Гноми: +1 AC', async () => {
        const base = await build(null);

        const dwarf = await build('dwarves');

        expect(
            statWithModifiers(
                [dwarf],
                dwarf.basicInfo.id,
                'armor',
                dwarf.combatStats.armorClass
            )
        ).toBe(
            statWithModifiers(
                [base],
                base.basicInfo.id,
                'armor',
                base.combatStats.armorClass
            ) + 1
        );
    });

    it('Ельфи: +1 to the attack roll for every attack kind', async () => {
        const elf = await build('elves');

        const id = elf.basicInfo.id;

        for (const attackKind of ['ranged', 'melee'] as const) {
            expect(
                collectModifiers([elf], id, { stat: 'attackBonus', attackKind })
                    .flat,
                attackKind
            ).toBe(1);
        }

        expect(collectModifiers([elf], id, { stat: 'attackBonus' }).flat).toBe(
            1
        );
    });

    it('Демони: fire resistance 50 % in a damage calculation', async () => {
        const demon = await build('demons');

        expect(
            applyResistance(demon, 20, 'fire', { rules: DEFAULT_RULES })
                .finalDamage
        ).toBe(10);
        expect(
            applyResistance(demon, 20, 'cold', { rules: DEFAULT_RULES })
                .finalDamage
        ).toBe(20);
    });

    it('Некроманти: morale always 0, immune to poison', async () => {
        const necro = await build('necromancers', -2);

        expect(effectiveMorale(necro, [necro])).toEqual({
            value: 0,
            ignored: true,
        });
        expect(hasImmunity(necro, 'poison')).toBe(true);
        expect(
            applyResistance(necro, 20, 'poison', { rules: DEFAULT_RULES })
                .finalDamage
        ).toBe(0);

        const human = await build('humans');

        expect(hasImmunity(human, 'poison')).toBe(false);
    });

    it('Люди: +1 morale for 2 rounds to the hero and allies at battle start; morale may stay below 0', async () => {
        const human = await build('humans', -2);

        const ally = {
            ...(await build(null)),
            basicInfo: { ...(await build(null)).basicInfo, id: 'ally' },
        };

        const foe = {
            ...(await build(null)),
            basicInfo: {
                ...(await build(null)).basicInfo,
                id: 'foe',
                side: ParticipantSide.ENEMY,
            },
        };

        const { participants } = runAbilities(
            [human, ally, foe],
            { type: 'battleStart' },
            { rules: DEFAULT_RULES, round: 1, rng: seq(0.5) }
        );

        const [h, a, f] = participants;

        expect(effectiveMorale(h, participants).value).toBe(-1);
        expect(effectiveMorale(a, participants).value).toBe(1);
        expect(effectiveMorale(f, participants).value).toBe(0);
        expect(h.battleData.activeEffects[0].duration).toBe(2);
    });

    it('Маги: 15 % resistance to spell damage, no extra slot', async () => {
        const base = await build(null);

        const mage = await build('mages');

        expect(
            applyResistance(mage, 20, 'magic', {
                rules: DEFAULT_RULES,
                fromSpell: true,
            }).finalDamage
        ).toBe(17);
        expect(
            applyResistance(mage, 20, 'fire', { rules: DEFAULT_RULES })
                .finalDamage
        ).toBe(20);
        expect(mage.spellcasting.spellSlots).toEqual(
            base.spellcasting.spellSlots
        );
    });

    it('Темні ельфи: advantage on the first attack of the battle only', async () => {
        const elf = await build('dark-elves');

        const foe = {
            ...(await build(null)),
            basicInfo: {
                ...(await build(null)).basicInfo,
                id: 'foe',
                side: ParticipantSide.ENEMY,
            },
        };

        const event = {
            type: 'attack',
            phase: 'before',
            actorId: elf.basicInfo.id,
            targetId: 'foe',
            attackKind: 'melee',
        } as const;

        const first = runAbilities([elf, foe], event, {
            rules: DEFAULT_RULES,
            round: 1,
            rng: seq(0.5),
        });

        expect(first.actionModifiers[elf.basicInfo.id]).toEqual([
            { kind: 'flag', flag: 'advantage', attackKind: 'all' },
        ]);

        const second = runAbilities(first.participants, event, {
            rules: DEFAULT_RULES,
            round: 1,
            rng: seq(0.5),
        });

        expect(second.actionModifiers[elf.basicInfo.id]).toBeUndefined();
    });
});

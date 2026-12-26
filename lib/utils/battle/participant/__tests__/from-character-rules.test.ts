import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import { moraleCapOf } from '@/systems/morale/rules/cap';
import { awaitsMoraleCheck } from '@/systems/morale/rules/check/awaits-check';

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
    morale: 1,
    controlledBy: 'u1',
    immunities: [],
    knownSpells: [],
    equipment: {},
    skillTreeProgress: {},
    personalSkillId: null,
    archetype: 'ranger',
};

const context = {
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

describe('createBattleParticipantFromCharacter: правила бою без повного контексту', () => {
    it('мораль вимкнена в зафіксованих правилах: moraleCap 0 і ходу ніщо не блокує', async () => {
        const rules = parseRules({
            system: { key: 'homm' },
            morale: { enabled: false },
        });

        const p = await createBattleParticipantFromCharacter(
            character as never,
            'b1',
            ParticipantSide.ALLY,
            undefined,
            context,
            { artifactRows: [], rules }
        );

        expect(moraleCapOf(p)).toBe(0);
        expect(
            awaitsMoraleCheck(
                {
                    participants: [p],
                    scene: { turnIndex: 0 },
                },
                p.basicInfo.id
            )
        ).toBe(false);
    });

    it('без rules лишаються типові: moraleCap 3', async () => {
        const p = await createBattleParticipantFromCharacter(
            character as never,
            'b1',
            ParticipantSide.ALLY,
            undefined,
            context,
            { rules: DEFAULT_RULES }
        );

        expect(moraleCapOf(p)).toBe(3);
    });
});

describe('createBattleParticipantFromCharacter: навички героя', () => {
    it('skills { stealth: true, foo: true } -> skillProficiencies [stealth]; без навичок поля немає', async () => {
        const p = await createBattleParticipantFromCharacter(
            { ...character, skills: { stealth: true, foo: true } } as never,
            'b1',
            ParticipantSide.ALLY,
            undefined,
            context,
            { rules: DEFAULT_RULES }
        );

        expect(p.abilities.skillProficiencies).toEqual(['stealth']);

        const q = await createBattleParticipantFromCharacter(
            { ...character, skills: {} } as never,
            'b1',
            ParticipantSide.ALLY,
            undefined,
            context,
            { rules: DEFAULT_RULES }
        );

        expect('skillProficiencies' in q.abilities).toBe(false);
    });

    it('manual half and expertise levels reach the snapshot', async () => {
        const p = await createBattleParticipantFromCharacter(
            {
                ...character,
                skills: { stealth: 2, arcana: 0.5, athletics: 1 },
            } as never,
            'b1',
            ParticipantSide.ALLY,
            undefined,
            context,
            { rules: DEFAULT_RULES }
        );

        expect(p.abilities.skillLevels).toEqual({ stealth: 2, arcana: 0.5 });
        expect([...(p.abilities.skillProficiencies ?? [])].sort()).toEqual([
            'athletics',
            'stealth',
        ]);
        expect('halfProficiency' in p.abilities).toBe(false);
    });
});

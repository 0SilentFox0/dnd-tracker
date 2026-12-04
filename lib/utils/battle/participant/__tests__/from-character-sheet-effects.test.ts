import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { DEFAULT_RULES as rules } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const base = {
    id: 'ch1',
    campaignId: 'c1',
    name: 'Hero',
    race: 'Human',
    class: 'Fighter',
    level: 3,
    strength: 10,
    dexterity: 10,
    constitution: 14,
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
    archetype: 'warrior',
    classes: [],
    resources: {},
    inspiration: false,
};

const entry = (id: string, expiresAt: number) => ({
    id,
    spellId: `sp-${id}`,
    name: `Spell ${id}`,
    casterId: 'x',
    casterName: 'Caster',
    modifiers: [{ kind: 'modifyStat', stat: 'armor', flat: 2 }],
    expiresAt,
});

const build = (sheetEffects: unknown[], gameMinutes?: number) =>
    createBattleParticipantFromCharacter(
        { ...base, sheetEffects } as never,
        'b1',
        ParticipantSide.ALLY,
        undefined,
        {
            ext: {},
            spells: [],
            allSkills: [],
            racesByName: { Human: null },
            campaign: { maxLevel: 20, gameMinutes },
            skillsById: {},
            artifactsById: {},
            rules,
        } as never
    );

describe('sheet effects carried into battle', () => {
    it('an active entry with 3 minutes left becomes a 30-round effect', async () => {
        const p = await build([entry('a', 103)], 100);

        const [effect] = p.battleData.activeEffects;

        expect(effect.duration).toBe(30);
        expect(effect.abilityEffects).toHaveLength(1);
        expect(effect.appliedAt.round).toBe(1);
    });

    it('an expired entry is not carried', async () => {
        const p = await build([entry('a', 100)], 100);

        expect(p.battleData.activeEffects).toEqual([]);
    });

    it('without gameMinutes in the context nothing is carried', async () => {
        const p = await build([entry('a', 103)]);

        expect(p.battleData.activeEffects).toEqual([]);
    });
});

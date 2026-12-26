import { describe, expect, it } from 'vitest';

import { collectCharacterAbilities } from '@/lib/utils/abilities/build/collect';
import {
    ABILITY_VARIABLES,
    variableNamesOf,
} from '@/lib/utils/abilities/engine/core/formula/variables';
import { RECIPES, recipesOf } from '@/lib/utils/abilities/templates';
import { CORE_RECIPES } from '@/lib/utils/abilities/templates/catalog';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { composition } from '@/lib/utils/rules/systems/catalog';

const BARE = composition({ key: 'dnd5e' });

const HOMM = composition({ key: 'homm' });

const skill = {
    id: 's1',
    name: 'Skill',
    abilities: [
        {
            id: 'a',
            name: 'A',
            trigger: { event: 'passive' },
            effects: [{ kind: 'modifyStat', stat: 'armor', flat: 1 }],
        },
    ],
};

const input = {
    skills: [
        {
            row: skill,
            mainSkillId: 'm',
            level: 'basic',
            mainSkillSpellGroupId: null,
        },
    ],
    race: null,
    artifacts: [],
    completedSets: [{ id: 'set', name: 'Set', abilities: skill.abilities }],
};

describe('ability variables by owner', () => {
    it('d20 owns *_mod and prof; morale is no variable', () => {
        expect(variableNamesOf(BARE).sort()).toEqual([
            'allies_on_field',
            'cells_moved',
            'cha_mod',
            'cha_score',
            'chosen_mod',
            'chosen_score',
            'class_level',
            'con_mod',
            'con_score',
            'dex_mod',
            'dex_score',
            'hero_level',
            'int_mod',
            'int_score',
            'lost_hp_percent',
            'prof',
            'spell_mod',
            'str_mod',
            'str_score',
            'warcry_power',
            'wis_mod',
            'wis_score',
        ]);
        expect(variableNamesOf(HOMM)).not.toContain('morale');
    });

    it('registry-wide dictionary still evaluates every name', () => {
        expect(Object.keys(ABILITY_VARIABLES)).not.toContain('morale');
        expect(ABILITY_VARIABLES.str_mod(createMockParticipant())).toEqual(
            expect.any(Number)
        );
    });
});

describe('recipes by owner', () => {
    it('condition recipes are not core, morale is gone', () => {
        expect(CORE_RECIPES.map((r) => r.id)).not.toContain('morale');
        expect(recipesOf(BARE).map((r) => r.id)).toContain('condition');
        expect(recipesOf(BARE).map((r) => r.id)).not.toContain('morale');
        expect(recipesOf(HOMM).map((r) => r.id)).not.toContain('morale');
        expect(RECIPES.map((r) => r.id)).not.toContain('morale');
    });
});

describe('stat options by owner', () => {
    const offered = (key: string) =>
        recipesOf(composition({ key })).find((r) => r.id === 'stats')?.params[0]
            .options ?? [];

    it('a campaign is offered the stats of its own systems only', () => {
        expect(offered('dnd5e')).toEqual(
            expect.arrayContaining(['armor', 'speed'])
        );
        expect(offered('dnd5e').filter((s) => s.startsWith('wfrp'))).toEqual(
            []
        );
        expect(offered('dnd5e')).not.toContain('morale');
        expect(offered('dnd5e')).not.toContain('spellSlots');
        expect(offered('homm')).not.toContain('morale');
        expect(offered('wfrp')).toContain('wfrpWs');
    });
});

describe('ability sources by owner', () => {
    it('skills need skilltrees and completed sets need artifactsets', () => {
        expect(collectCharacterAbilities(input, BARE)).toEqual([]);
        expect(
            collectCharacterAbilities(input, HOMM).map((a) => a.source.type)
        ).toEqual(['skill', 'artifactSet']);
    });
});

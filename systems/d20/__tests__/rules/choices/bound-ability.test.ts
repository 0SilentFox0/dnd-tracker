import { describe, expect, it } from 'vitest';

import {
    boundAbilityOf,
    withBoundAbility,
} from '@/systems/d20/rules/choices/selections/bound-ability';
import { choiceSelections } from '@/systems/d20/rules/choices/selections/selections';
import type { Choice, FeatData } from '@/systems/d20/types/choices';
import type { Ability } from '@/types/abilities';

const formulaAbility = (formula: string): Ability => ({
    id: 'a',
    name: 'a',
    trigger: { event: 'passive' },
    effects: [{ kind: 'tempHp', amount: { formula } }] as never,
});

const abilityChoice: Choice = {
    id: 'ability',
    label: 'Ability',
    level: 1,
    count: 1,
    kind: 'abilityScore',
    points: 1,
    abilities: ['wisdom', 'charisma'],
    bindsAbility: true,
};

const feat = (over: Partial<FeatData>): FeatData => ({
    id: 'f',
    name: 'F',
    icon: null,
    type: 'general',
    prerequisite: {},
    repeatable: false,
    description: null,
    abilities: [],
    choices: [],
    ...over,
});

const select = (f: FeatData, picks = {}) =>
    choiceSelections({
        race: null,
        raceChoices: {},
        classes: [],
        feats: [{ id: f.id, picks, source: 'dm' }],
        featsById: { [f.id]: f },
        level: 4,
    });

describe('boundAbilityOf', () => {
    it('returns the picked key, the allowed list before a pick, null without a binder', () => {
        expect(
            boundAbilityOf([abilityChoice], { ability: [{ id: 'charisma' }] })
        ).toBe('charisma');
        expect(boundAbilityOf([abilityChoice], {})).toEqual([
            'wisdom',
            'charisma',
        ]);
        expect(boundAbilityOf([{ ...abilityChoice, bindsAbility: undefined }], {})).toBeNull();
    });

    it('option choice allows its option ids', () => {
        const c: Choice = {
            id: 'spellcasting-ability',
            label: 'A',
            level: 1,
            count: 1,
            kind: 'option',
            bindsAbility: true,
            options: ['intelligence', 'wisdom'].map((id) => ({
                id,
                name: id,
                abilities: [],
            })),
        };

        expect(boundAbilityOf([c], {})).toEqual(['intelligence', 'wisdom']);
    });
});

describe('withBoundAbility', () => {
    it('substitutes mod and score for the key', () => {
        const [a] = withBoundAbility(
            [formulaAbility('hero_level + chosen_mod'), formulaAbility('chosen_score')],
            'charisma'
        );

        expect(JSON.stringify(a)).toContain('hero_level + cha_mod');
    });

    it('allowed list becomes nested max', () => {
        const [a] = withBoundAbility(
            [formulaAbility('chosen_mod')],
            ['intelligence', 'wisdom', 'charisma']
        );

        expect(JSON.stringify(a)).toContain('max(int_mod, max(wis_mod, cha_mod))');
    });

    it('null or no placeholder keeps the same array', () => {
        const list = [formulaAbility('hero_level')];

        expect(withBoundAbility(list, 'wisdom')).toBe(list);
        expect(withBoundAbility([formulaAbility('chosen_mod')], null)).toHaveLength(1);
    });
});

describe('choiceSelections bound ability', () => {
    const leader = feat({
        abilities: [formulaAbility('hero_level + chosen_mod')],
        choices: [abilityChoice],
    });

    const formulaOf = (s: ReturnType<typeof select>) =>
        JSON.stringify(s.groups.flatMap((g) => g.abilities));

    it('Inspiring Leader with a charisma pick uses cha_mod', () => {
        expect(
            formulaOf(select(leader, { ability: [{ id: 'charisma' }] }))
        ).toContain('hero_level + cha_mod');
    });

    it('without a pick falls back to the max of the allowed abilities', () => {
        expect(formulaOf(select(leader))).toContain(
            'max(wis_mod, cha_mod)'
        );
    });

    it('a feat without bindsAbility is unchanged', () => {
        const plain = feat({ abilities: [formulaAbility('hero_level + chosen_mod')] });

        expect(formulaOf(select(plain))).toContain('chosen_mod');
    });

    it('Irresistible Offense with a dexterity pick uses dex_score', () => {
        const f = feat({
            abilities: [formulaAbility('chosen_score')],
            choices: [abilityChoice],
        });

        expect(
            formulaOf(select(f, { ability: [{ id: 'dexterity' }] }))
        ).toContain('dex_score');
    });

    it('castWithBound spell picks record the chosen ability only after a choice', () => {
        const initiate = feat({
            choices: [
                {
                    id: 'spellcasting-ability',
                    label: 'A',
                    level: 1,
                    count: 1,
                    kind: 'option',
                    bindsAbility: true,
                    options: ['intelligence', 'wisdom'].map((id) => ({
                        id,
                        name: id,
                        abilities: [],
                    })),
                },
                {
                    id: 'spell',
                    label: 'Spell',
                    level: 1,
                    count: 1,
                    kind: 'spell',
                    castWithBound: true,
                    spells: { lists: ['Cleric'], minLevel: 1, maxLevel: 1 },
                },
            ],
        });

        const picks = {
            'spellcasting-ability': [{ id: 'wisdom' }],
            spell: [{ id: 'sp-bless' }],
        };

        expect(select(initiate, picks).spellAbility).toEqual({
            'sp-bless': 'wisdom',
        });
        expect(select(initiate, { spell: [{ id: 'sp-bless' }] }).spellAbility).toEqual({});
    });
});

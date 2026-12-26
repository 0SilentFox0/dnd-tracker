import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import {
    makeEffect,
    makeParticipant,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import { withInlineDefinition } from '@/lib/utils/battle/spell/source/inline-grant';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type SpellEffect,
    SpellEffectSchema,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const get = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 600);

const effectsOf = (slug: string) => get(slug)?.spellEffects ?? [];

const castable = (
    slug: string,
    level: number,
    over: Partial<CastableSpell['definition']> = {}
): CastableSpell => ({
    id: slug,
    name: slug,
    level,
    groupId: null,
    definition: {
        dice: 0,
        cost: 'action',
        targeting: get(slug).targeting ?? { kind: 'ally' },
        resolution: { kind: 'auto' },
        effects: effectsOf(slug) as SpellEffect[],
        raceModifiers: [],
        ...over,
    },
});

const caster = (slot: number) => {
    const p = makeParticipant({ id: 'c' });

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            spellSlots: { [slot]: { max: 1, current: 1 } },
        },
    };
};

const condition = (id: string, type: string) =>
    makeEffect(id, {
        type: 'condition',
        effects: [{ type, value: 1 }],
    });

const withEffects = (
    p: BattleParticipant,
    effects: ReturnType<typeof makeEffect>[]
): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, activeEffects: effects },
});

const castOn = (
    spell: CastableSpell,
    slot: number,
    target: BattleParticipant,
    over: { optionIndex?: number } = {}
) => {
    const c = caster(slot);

    return castSpell({
        rules: DEFAULT_RULES,
        caster: c,
        spell,
        targetIds: [target.basicInfo.id],
        allParticipants: [c, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: seq(0.5),
        castLevel: slot,
        slotKey: String(slot),
        ...over,
    });
};

const find = (r: { allParticipantsUpdated: BattleParticipant[] }, id: string) =>
    r.allParticipantsUpdated.find((p) => p.basicInfo.id === id)!;

describe('p11d restoration data', () => {
    it('effects satisfy the schema', () => {
        for (const slug of [
            'lesser-restoration',
            'greater-restoration',
            'heal',
            'mass-heal',
            'remove-curse',
            'dispel-evil-and-good',
        ])
            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);
    });

    it('heal gives 70 at its own level and +10 per slot level above', () => {
        const hurt = () => makeParticipant({ id: 'a', hp: 1, maxHp: 500 });

        const base = castOn(castable('heal', 6), 6, hurt());

        const up = castOn(castable('heal', 6), 7, hurt());

        expect(find(base, 'a').combatStats.currentHp).toBe(71);
        expect(find(up, 'a').combatStats.currentHp).toBe(81);
    });

    it('heal also ends blinded, deafened and poisoned but not other states', () => {
        const target = withEffects(
            makeParticipant({ id: 'a', hp: 1, maxHp: 500 }),
            [
                condition('b', 'blinded'),
                condition('p', 'poisoned'),
                condition('s', 'stunned'),
            ]
        );

        const out = find(castOn(castable('heal', 6), 6, target), 'a');

        expect(out.battleData.activeEffects.map((e) => e.id)).toEqual(['s']);
    });

    it.each([
        [0, 'blinded'],
        [1, 'deafened'],
        [2, 'paralyzed'],
        [3, 'poisoned'],
    ])('lesser-restoration option %i ends only %s', (optionIndex, picked) => {
        const target = withEffects(makeParticipant({ id: 'a' }), [
            condition('blinded', 'blinded'),
            condition('deafened', 'deafened'),
            condition('paralyzed', 'paralyzed'),
            condition('poisoned', 'poisoned'),
        ]);

        const out = find(
            castOn(castable('lesser-restoration', 2), 2, target, {
                optionIndex,
            }),
            'a'
        );

        expect(out.battleData.activeEffects.map((e) => e.id)).not.toContain(
            picked
        );
        expect(out.battleData.activeEffects).toHaveLength(3);
    });

    it('greater-restoration removes only the chosen option', () => {
        const target = withEffects(makeParticipant({ id: 'a' }), [
            condition('charmed', 'charmed'),
            condition('petrified', 'petrified'),
        ]);

        const out = find(
            castOn(castable('greater-restoration', 5), 5, target, {
                optionIndex: 1,
            }),
            'a'
        );

        expect(out.battleData.activeEffects.map((e) => e.id)).toEqual([
            'petrified',
        ]);
    });

    it('remove-curse ends bestow-curse and hex', () => {
        const target = withEffects(makeParticipant({ id: 'a' }), [
            makeEffect('curse', {
                type: 'debuff',
                abilityKey: 'spell:srd-2024_bestow-curse#0',
            }),
            makeEffect('hex', {
                type: 'debuff',
                abilityKey: 'spell:srd-2024_hex#0',
            }),
            makeEffect('other', { type: 'debuff', abilityKey: 'spell:x#0' }),
        ]);

        const out = find(castOn(castable('remove-curse', 3), 3, target), 'a');

        expect(out.battleData.activeEffects.map((e) => e.id)).toEqual([
            'other',
        ]);
    });
});

describe('dispel-evil-and-good functions', () => {
    const cast = () => {
        const c = caster(5);

        return castSpell({
            rules: DEFAULT_RULES,
            caster: c,
            spell: castable('dispel-evil-and-good', 5, {
                concentration: true,
            }),
            targetIds: ['c'],
            allParticipants: [c],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: seq(0.5),
            castLevel: 5,
        });
    };

    const grantOf = (label: string) =>
        cast().casterUpdated.spellcasting.grants?.find(
            (g) => g.label === label
        );

    it('shields the caster against the five types and grants two functions', () => {
        const flag = effectsOf('dispel-evil-and-good').find(
            (e) => e.kind === 'flag'
        );

        expect(flag).toMatchObject({
            flag: 'disadvantageForAttackers',
            vsCreatureTypes: [
                'celestial',
                'elemental',
                'fey',
                'fiend',
                'undead',
            ],
        });
        expect(grantOf('Break Enchantment')).toBeDefined();
        expect(grantOf('Dismissal')).toBeDefined();
    });

    it('Break Enchantment frees a charmed creature and ends the concentration', () => {
        const start = cast();

        const grant = grantOf('Break Enchantment')!;

        const charmed = withEffects(makeParticipant({ id: 'a' }), [
            condition('charm', 'charmed'),
            condition('stun', 'stunned'),
        ]);

        const spell = withInlineDefinition(
            castable('dispel-evil-and-good', 5),
            grant
        );

        const r = castSpell({
            rules: DEFAULT_RULES,
            caster: start.casterUpdated,
            spell,
            targetIds: ['a'],
            allParticipants: [start.casterUpdated, charmed],
            currentRound: 2,
            battleId: 'b',
            diceRolls: [],
            rng: seq(0.5),
            grant,
        });

        expect(find(r, 'a').battleData.activeEffects.map((e) => e.id)).toEqual([
            'stun',
        ]);
        expect(
            find(r, 'c').battleData.activeEffects.some(
                (e) => e.concentration || e.concentrationOf
            )
        ).toBe(false);
    });

    it('Dismissal only targets the five creature types', () => {
        const grant = grantOf('Dismissal')!;

        expect(grant.inline?.targeting).toMatchObject({
            kind: 'enemy',
            filter: {
                creatureTypes: [
                    'celestial',
                    'elemental',
                    'fey',
                    'fiend',
                    'undead',
                ],
            },
        });
        expect(grant.inline?.resolution).toMatchObject({
            kind: 'save',
            ability: 'charisma',
        });
        expect(JSON.stringify(grant.inline?.effects)).toContain('banish');
    });
});

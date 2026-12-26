import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { MONSTER_ACTION_OVERRIDES } from '../overrides/monster-actions';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type SpellEffect,
    SpellEffectSchema,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const ABOLETH = 'srd-2024_aboleth_dominate-mind';

const VORTEX = 'srd-2024_invisible-stalker_vortex';

const DOMINATES = [
    'srd-2024_dominate-person',
    'srd-2024_dominate-beast',
    'srd-2024_dominate-monster',
];

const effectsOf = (row: { spellEffects?: unknown }) =>
    row.spellEffects as SpellEffect[];

const castAboleth = (roll: number): BattleParticipant => {
    const caster = makeParticipant({ id: 'c' });

    const target = makeParticipant({
        id: 'e',
        side: ParticipantSide.ENEMY,
        hp: 100,
        maxHp: 100,
    });

    const spell: CastableSpell = {
        id: ABOLETH,
        name: 'Dominate Mind',
        level: 0,
        groupId: null,
        definition: {
            dice: 1,
            dieSides: 6,
            cost: 'action',
            targeting: { kind: 'enemy' },
            resolution: {
                kind: 'save',
                ability: 'wisdom',
                onSuccess: 'none',
                dc: 16,
            },
            effects: effectsOf(MONSTER_ACTION_OVERRIDES[ABOLETH]),
            raceModifiers: [],
        } as CastableSpell['definition'],
    };

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell,
        targetIds: ['e'],
        allParticipants: [caster, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [2],
        saveRolls: [{ participantId: 'e', roll }],
        rng: seq(0.5),
        castLevel: 0,
        slotKey: '0',
    } as never);

    return r.allParticipantsUpdated.find(
        (p) => p.basicInfo.id === 'e'
    ) as BattleParticipant;
};

describe('p12 D2 aboleth dominate mind', () => {
    it('rows satisfy the schema', () => {
        for (const e of effectsOf(MONSTER_ACTION_OVERRIDES[ABOLETH]))
            expect(SpellEffectSchema.safeParse(e).success).toBe(true);
    });

    it('a failed save swaps sides, with the charm linked to charmed', () => {
        const p = castAboleth(1);

        const charmed = p.battleData.activeEffects.find((e) =>
            e.effects.some((m) => m.type === 'charmed')
        );

        const charm = p.battleData.activeEffects.find((e) => e.charmOrigin);

        expect(charmed?.saveEnds).toMatchObject({
            ability: 'wisdom',
            when: 'trigger',
        });
        expect(charmed?.endsOn).toContain('sourceDown');
        expect(charm?.linkedTo).toBe(charmed?.id);
        expect(p.basicInfo.side).toBe(ParticipantSide.ALLY);
    });

    it('ending charmed early gives the side back', () => {
        const p = castAboleth(1);

        const { participant } = removeEffects(p, (e) =>
            e.effects.some((m) => m.type === 'charmed')
        );

        expect(participant.basicInfo.side).toBe(ParticipantSide.ENEMY);
    });

    it('a passed save changes nothing', () => {
        const p = castAboleth(20);

        expect(p.battleData.activeEffects).toEqual([]);
        expect(p.basicInfo.side).toBe(ParticipantSide.ENEMY);
    });
});

describe('p12 D2 dominate spells', () => {
    it.each(DOMINATES)(
        '%s repeats the save only on damage and restores the side',
        (slug) => {
            const list = effectsOf(SPELL_OVERRIDES[slug]);

            for (const e of list)
                expect(
                    SpellEffectSchema.safeParse(resolveSpellDuration(e, 100))
                        .success
                ).toBe(true);

            expect(list).toContainEqual(
                expect.objectContaining({
                    kind: 'applyCondition',
                    condition: 'charmed',
                    saveEnds: { ability: 'wisdom', when: 'trigger' },
                })
            );
            expect(list).toContainEqual(
                expect.objectContaining({
                    kind: 'charm',
                    linkedToCondition: 'charmed',
                })
            );
            expect(list).toContainEqual(
                expect.objectContaining({
                    kind: 'grantAbility',
                    ability: expect.objectContaining({
                        id: 'repeat-save-on-damage',
                    }),
                })
            );
        }
    );
});

describe('p12 D3 verbal-only casting block data', () => {
    it('vortex: linked verbal block and a source-turn damage tick', () => {
        const list = effectsOf(MONSTER_ACTION_OVERRIDES[VORTEX]);

        for (const e of list)
            expect(SpellEffectSchema.safeParse(e).success).toBe(true);

        expect(list).toContainEqual(
            expect.objectContaining({
                kind: 'flag',
                flag: 'spellFailure',
                percent: 100,
                verbalOnly: true,
                linkedToCondition: 'grappled',
            })
        );
        expect(list).toContainEqual(
            expect.objectContaining({ kind: 'dot', tick: 'sourceTurnStart' })
        );
    });

    it('silence blocks only verbal spells, not every spell', () => {
        const json = JSON.stringify(SPELL_OVERRIDES['srd-2024_silence']);

        expect(json).toContain('"verbalOnly":true');
        expect(json).not.toContain('disable_spell_casting');
    });
});

import { describe, expect, it } from 'vitest';

import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { grantedAbilitiesOf } from '@/lib/utils/abilities/engine/core/participants';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import { applyGrantAbilities } from '@/lib/utils/battle/spell/cast/grants/ability';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import {
    beginConcentration,
    dropConcentration,
    tagConcentration,
} from '@/systems/d20/rules/concentration/sustain';
import { rollSaveEnds } from '@/systems/d20/rules/saves/save-ends';
import type { BattleParticipant } from '@/types/battle';

const spell = resolved(
    {
        id: 'sp',
        name: 'Spell',
        trigger: { event: 'spellCast' },
        effects: [],
    } as never,
    { type: 'effect', id: 'sp1', name: 'Spell' }
);

const granted = resolved({
    trigger: { event: 'passive' },
    effects: [{ kind: 'note', text: 'x' }],
});

const cast = (extra: Record<string, unknown>, times = 1) => {
    const flow = {
        ps: [makeParticipant({ id: 'c' }), makeParticipant({ id: 'h' })],
        messages: [],
        summons: [],
        ctx: { round: 1, rng: seq(0), rules: DEFAULT_RULES },
    };

    for (let i = 0; i < times; i++)
        applyGrantAbilities({
            flow,
            effects: [
                {
                    kind: 'grantAbility',
                    ability: granted,
                    target: 'targets',
                    duration: { rounds: 3 },
                    ...extra,
                },
            ] as unknown as SpellEffect[],
            casterId: 'c',
            castId: 'cast',
            targetIds: ['h'],
            ability: spell,
            saveDc: 14,
            round: 1,
        });

    return flow.ps.find((p) => p.basicInfo.id === 'h') as BattleParticipant;
};

const SAVE = {
    saveEnds: { ability: 'wisdom' },
    markers: ['no_bonus_action', 'no_reaction'],
};

describe('grantAbility carrier with saveEnds and markers', () => {
    it('stamps the caster DC and the markers on the carrier', () => {
        const h = cast(SAVE);

        const [effect] = h.battleData.activeEffects;

        expect(effect.type).toBe('debuff');
        expect(effect.saveEnds).toEqual({
            ability: 'wisdom',
            dc: 14,
            vsSpell: true,
        });
        expect(hasEffectMarker(h, 'no_bonus_action')).toBe(true);
        expect(hasEffectMarker(h, 'no_reaction')).toBe(true);
    });

    it('a successful end save drops the carrier, the ability and the markers', () => {
        const h = cast(SAVE);

        const out = rollSaveEnds(h, [h], DEFAULT_RULES, () => 0.99).participant;

        expect(out.battleData.activeEffects).toEqual([]);
        expect(grantedAbilitiesOf(out)).toEqual([]);
        expect(hasEffectMarker(out, 'no_bonus_action')).toBe(false);
    });

    it('a failed end save keeps the carrier', () => {
        const h = cast(SAVE);

        const out = rollSaveEnds(h, [h], DEFAULT_RULES, () => 0).participant;

        expect(out.battleData.activeEffects).toHaveLength(1);
    });

    it('a repeated cast keeps one carrier and does not duplicate markers', () => {
        const h = cast(SAVE, 2);

        expect(h.battleData.activeEffects).toHaveLength(1);
        expect(h.battleData.activeEffects[0].effects).toHaveLength(2);
    });

    it('without the new fields the carrier is a plain buff', () => {
        const [effect] = cast({}).battleData.activeEffects;

        expect(effect.type).toBe('buff');
        expect(effect.saveEnds).toBeUndefined();
        expect(effect.effects).toEqual([]);
    });

    it('dropping the caster concentration removes the carrier and its ability', () => {
        const flow = {
            ps: [makeParticipant({ id: 'c' }), makeParticipant({ id: 'h' })],
            messages: [],
            summons: [],
            ctx: { round: 1, rng: seq(0), rules: DEFAULT_RULES },
        };

        const begun = beginConcentration(flow.ps, 'c', 'c:sp@1#0', 'Spell', 3);

        flow.ps = begun.participants;

        const before = flow.ps;

        applyGrantAbilities({
            flow,
            effects: [
                {
                    kind: 'grantAbility',
                    ability: granted,
                    target: 'targets',
                    duration: { rounds: 3 },
                    ...SAVE,
                },
            ] as unknown as SpellEffect[],
            casterId: 'c',
            castId: 'cast',
            targetIds: ['h'],
            ability: spell,
            saveDc: 14,
            round: 1,
        });

        const tagged = tagConcentration(
            before,
            flow.ps,
            { casterId: 'c', castId: 'c:sp@1#0' },
            spell.key
        );

        const out = dropConcentration(tagged, 'c', '').participants.find(
            (p) => p.basicInfo.id === 'h'
        ) as BattleParticipant;

        expect(out.battleData.activeEffects).toEqual([]);
        expect(grantedAbilitiesOf(out)).toEqual([]);
    });
});

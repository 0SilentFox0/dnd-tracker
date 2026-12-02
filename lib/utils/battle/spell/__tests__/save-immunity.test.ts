import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { castSpell } from '@/lib/utils/battle/spell';
import {
    saveImmunityKey,
    withSaveImmunity,
} from '@/lib/utils/battle/spell/save-immunity';
import { participantImmuneToSpell } from '@/lib/utils/battle/spell/spell-immunity';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const spellOf = (id: string, immunityAfterSave: { rounds?: number; hours?: number }): CastableSpell => ({
    id,
    name: id,
    level: 1,
    groupId: 'g',
    definition: {
        dice: 2,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: {
            kind: 'save',
            ability: 'wisdom',
            onSuccess: 'none',
            immunityAfterSave,
        },
        effects: [
            { kind: 'applyCondition', condition: 'frightened', duration: { rounds: 3 } },
        ],
        raceModifiers: [],
    } as CastableSpell['definition'],
});

const caster = (id: string) => {
    const base = makeParticipant({ id });

    return {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: { '1': { max: 4, current: 4 } },
        },
    };
};

const cast = (
    c: BattleParticipant,
    spell: CastableSpell,
    target: BattleParticipant,
    roll: number
) =>
    castSpell({
        rules: DEFAULT_RULES,
        caster: c,
        spell,
        targetIds: [target.basicInfo.id],
        allParticipants: [c, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [3, 3],
        saveRolls: [{ participantId: target.basicInfo.id, roll }],
        rng: seq(0.5),
    });

const victim = () => makeParticipant({ id: 'e', side: ParticipantSide.ENEMY });

const markers = (p: BattleParticipant, key: string) =>
    p.battleData.activeEffects.filter((e) => e.abilityKey === key);

const key = saveImmunityKey('visage', 'c');

describe('immunityAfterSave', () => {
    it('a successful save leaves a marker', () => {
        const c = caster('c');

        const r = cast(c, spellOf('visage', { hours: 1 }), victim(), 20);

        const e = r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e')!;

        expect(markers(e, key)).toHaveLength(1);
    });

    it('a failed save leaves no marker', () => {
        const r = cast(caster('c'), spellOf('visage', { hours: 1 }), victim(), 1);

        const e = r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e')!;

        expect(markers(e, key)).toHaveLength(0);
    });

    it('the same caster and spell is blocked, others are not', () => {
        const c = caster('c');

        const marked = withSaveImmunity(victim(), {
            spellId: 'visage',
            spellName: 'visage',
            caster: c,
            hours: 1,
            round: 1,
        });

        expect(participantImmuneToSpell(marked, 'visage', [marked], undefined, 'c')).toBe(true);
        expect(participantImmuneToSpell(marked, 'visage', [marked], undefined, 'other')).toBe(false);
        expect(participantImmuneToSpell(marked, 'other-spell', [marked], undefined, 'c')).toBe(false);
        expect(participantImmuneToSpell(marked, 'visage', [marked])).toBe(false);
    });

    it('a repeat cast by the same caster is immune and rolls no save', () => {
        const c = caster('c');

        const marked = withSaveImmunity(victim(), {
            spellId: 'visage',
            spellName: 'visage',
            caster: c,
            hours: 1,
            round: 1,
        });

        const r = cast(c, spellOf('visage', { hours: 1 }), marked, 1);

        const e = r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e')!;

        expect(e.battleData.activeEffects.some((x) => x.name === 'frightened')).toBe(false);
        expect(JSON.stringify(r.messages)).toContain('battleActions.spell.immune');
        expect(r.battleAction.actionDetails.savingThrows).toBeUndefined();
    });

    it('a repeated success does not duplicate the marker', () => {
        const c = caster('c');

        const once = withSaveImmunity(victim(), {
            spellId: 'visage',
            spellName: 'visage',
            caster: c,
            hours: 1,
            round: 1,
        });

        const twice = withSaveImmunity(once, {
            spellId: 'visage',
            spellName: 'visage',
            caster: c,
            hours: 1,
            round: 2,
        });

        expect(markers(twice, key)).toHaveLength(1);

        const { participant: cleared } = removeEffects(
            twice,
            (e) => e.abilityKey === key
        );

        expect(markers(cleared, key)).toHaveLength(0);
    });

    it('rounds sets a finite duration; hours lasts the whole battle', () => {
        const c = caster('c');

        const finite = withSaveImmunity(victim(), {
            spellId: 'visage',
            spellName: 'visage',
            caster: c,
            rounds: 2,
            round: 1,
        });

        const long = withSaveImmunity(victim(), {
            spellId: 'visage',
            spellName: 'visage',
            caster: c,
            hours: 1,
            round: 1,
        });

        expect(markers(finite, key)[0].duration).toBe(2);
        expect(markers(long, key)[0].permanent).toBe(true);
    });
});

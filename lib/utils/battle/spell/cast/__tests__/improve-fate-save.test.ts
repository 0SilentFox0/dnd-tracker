import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const spell: CastableSpell = {
    id: 'sp',
    name: 'Blast',
    level: 1,
    groupId: 'g',
    definition: {
        dice: 2,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: {
            kind: 'save',
            ability: 'constitution',
            onSuccess: 'none',
        },
        effects: [],
        raceModifiers: [],
    } as CastableSpell['definition'],
};

const fate = resolved({
    id: 'fate',
    trigger: { event: 'passive' },
    limits: { perBattle: 1 },
    effects: [
        {
            kind: 'rollModifier',
            roll: 'save',
            mode: 'addDice',
            dice: '1d4',
            target: 'allAllies',
        },
    ],
} as never);

const cast = (abilities: ReturnType<typeof resolved>[]) => {
    const base = makeParticipant({ id: 'c' });

    const caster = {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: { '1': { max: 2, current: 2 } },
        },
    };

    const mk = (id: string, ab: ReturnType<typeof resolved>[] = []) =>
        makeParticipant({ id, side: ParticipantSide.ENEMY, abilities: ab });

    const all = [caster, mk('a1'), mk('a2'), mk('bard', abilities)];

    return castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell,
        targetIds: ['a1', 'a2'],
        allParticipants: all,
        currentRound: 1,
        battleId: 'b',
        diceRolls: [3, 3],
        saveRolls: [
            { participantId: 'a1', roll: 13 },
            { participantId: 'a2', roll: 13 },
        ],
        grant: { spellId: 'sp', dc: 15, via: 'slotOrGrant' },
        rng: seq(0.99),
    });
};

describe('save roll modifiers in spells', () => {
    it('limited ally bonus flips only the first failed save and is recorded', () => {
        const r = cast([fate]);

        const saves = r.battleAction.actionDetails.savingThrows ?? [];

        expect(saves.find((s) => s.participantId === 'a1')?.result).toBe(
            'success'
        );
        expect(saves.find((s) => s.participantId === 'a2')?.result).toBe(
            'fail'
        );

        const bard = r.allParticipantsUpdated.find(
            (p) => p.basicInfo.id === 'bard'
        );

        expect(bard?.battleData.abilityUsage?.[fate.key]?.battle).toBe(1);
        expect(JSON.stringify(r.messages)).toContain('rollMods.addDice');
    });

    it('without the modifier both saves fail', () => {
        const r = cast([]);

        const saves = r.battleAction.actionDetails.savingThrows ?? [];

        expect(saves).toHaveLength(2);
        expect(saves.every((s) => s.result === 'fail')).toBe(true);
    });
});

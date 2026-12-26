import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { grantedAbilitiesOf } from '@/lib/utils/abilities/engine/core/participants';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ChooseOneOption } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 40,
    rows: 10,
    background: null,
    opacity: 0.3,
};

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 5 } },
});

const caster = (): BattleParticipant => {
    const c = at(makeParticipant({ id: 'c' }), 0);

    return {
        ...c,
        spellcasting: {
            ...c.spellcasting,
            spellSlots: { '1': { max: 4, current: 4 } },
        },
    };
};

const grant = (id: string): ChooseOneOption => ({
    kind: 'grantAbility',
    target: 'targets',
    duration: { rounds: 5 },
    ability: {
        id,
        name: id,
        trigger: { event: 'turnEnd' },
        effects: [
            { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
        ],
    },
});

const spell: CastableSpell = {
    id: 'sp',
    name: 'Choice Ward',
    level: 1,
    groupId: null,
    definition: {
        dice: 0,
        cost: 'action',
        targeting: { kind: 'ally' },
        resolution: { kind: 'auto' },
        effects: [{ kind: 'chooseOne', options: [grant('a'), grant('b')] }],
        raceModifiers: [],
    },
};

const cast = (all: BattleParticipant[], optionIndex: number) =>
    castSpell({
        rules: DEFAULT_RULES,
        caster: all.find((p) => p.basicInfo.id === 'c') as BattleParticipant,
        spell,
        targetIds: ['t'],
        allParticipants: all,
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0.5,
        map,
        optionIndex,
    }).allParticipantsUpdated as BattleParticipant[];

const target = (ps: BattleParticipant[]) =>
    ps.find((p) => p.basicInfo.id === 't') as BattleParticipant;

describe('chooseOne grantAbility cast', () => {
    const all = [caster(), at(makeParticipant({ id: 't' }), 1)];

    it('grants the abilities of the chosen option only', () => {
        const granted = grantedAbilitiesOf(target(cast(all, 1)));

        expect(granted.map((g) => g.id)).toEqual(['b']);
    });

    it('recasting the same option replaces instead of duplicating', () => {
        const ps = cast(cast(all, 0), 0);

        expect(target(ps).battleData.activeEffects).toHaveLength(1);
        expect(grantedAbilitiesOf(target(ps))).toHaveLength(1);
    });

    it('casting another option keeps both, keyed per option', () => {
        const ps = cast(cast(all, 0), 1);

        expect(
            grantedAbilitiesOf(target(ps))
                .map((g) => g.id)
                .sort()
        ).toEqual(['a', 'b']);
    });
});

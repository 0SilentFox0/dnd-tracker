import { describe, expect, it } from 'vitest';

import { caster } from './fixtures';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyDepartCondition } from '@/lib/utils/battle/spell/cast/movement/depart-condition';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const map: BattleMapConfig = { cols: 20, rows: 10, background: null, opacity: 0.3 };

const at = (p: BattleParticipant, position: GridPoint): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position },
});

const state = (ps: BattleParticipant[]) => {
    const flow = {
        ps,
        messages: [] as unknown[],
        ctx: { map, rules: WFRP_RULES, round: 1 },
    };

    return {
        flow,
        caster: ps[0],
        castMargin: 2,
        rng: () => 0.5,
        spell: {
            definition: {
                casting: { magic: { cn: 8, kind: 'arcane', overcast: null } },
            },
        },
    } as unknown as SpellCastState;
};

describe('applyDepartCondition', () => {
    it('applies the condition to adjacent enemies only', () => {
        const ps = [
            at(caster(), { x: 5, y: 5 }),
            at(makeParticipant({ id: 'near', side: ParticipantSide.ENEMY }), { x: 6, y: 5 }),
            at(makeParticipant({ id: 'far', side: ParticipantSide.ENEMY }), { x: 12, y: 5 }),
            at(makeParticipant({ id: 'friend', side: ParticipantSide.ALLY }), { x: 4, y: 5 }),
        ];

        const s = state(ps);

        applyDepartCondition(s, 'surprised');

        const by = (id: string) => s.flow.ps.find((p) => p.basicInfo.id === id)!;

        expect(conditionLevel(by('near'), 'surprised')).toBe(1);
        expect(conditionLevel(by('far'), 'surprised')).toBe(0);
        expect(conditionLevel(by('friend'), 'surprised')).toBe(0);
    });
});

import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { processTurnStart } from '@/lib/utils/battle/turn/start/enter-source-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { rollSaveEnds } from '@/systems/d20/rules/saves/save-ends';
import type { BattleParticipant } from '@/types/battle';

const make = (id: string): BattleParticipant => {
    const p = createMockParticipant();

    return { ...p, basicInfo: { ...p.basicInfo, id } };
};

const caster = make('caster');

const withBlind = (dc: number): BattleParticipant => {
    const t = make('target');

    return {
        ...t,
        battleData: {
            ...t.battleData,
            activeEffects: [
                makeEffect('blind', {
                    type: 'debuff',
                    duration: 2,
                    source: { type: 'spell', participantId: 'caster' } as never,
                    saveEnds: {
                        ability: 'wisdom',
                        dc,
                        when: 'sourceTurnStart',
                    },
                }),
            ],
        },
    };
};

const hasBlind = (ps: BattleParticipant[]) =>
    ps
        .find((p) => p.basicInfo.id === 'target')
        ?.battleData.activeEffects.some((e) => e.id === 'blind');

describe('saveEnds.when sourceTurnStart', () => {
    it('is skipped by the holder end-of-turn pass', () => {
        const target = withBlind(0);

        const out = rollSaveEnds(target, [caster, target], DEFAULT_RULES, () => 0.99, 1);

        expect(out.results ?? []).toHaveLength(0);
        expect(
            out.participant.battleData.activeEffects.some((e) => e.id === 'blind')
        ).toBe(true);
    });

    it("is rolled at the start of the source's turn and ends on a success", () => {
        const target = withBlind(0);

        const out = processTurnStart(caster, 2, [caster, target], () => 0.99, null, DEFAULT_RULES);

        expect(hasBlind(out.participants)).toBe(false);
    });

    it('stays on a failed save', () => {
        const target = withBlind(99);

        const out = processTurnStart(caster, 2, [caster, target], () => 0.01, null, DEFAULT_RULES);

        expect(hasBlind(out.participants)).toBe(true);
    });

    it("is not rolled at the start of another creature's turn", () => {
        const target = withBlind(0);

        const out = processTurnStart(target, 2, [caster, target], () => 0.99, null, DEFAULT_RULES);

        expect(hasBlind(out.participants)).toBe(true);
    });
});

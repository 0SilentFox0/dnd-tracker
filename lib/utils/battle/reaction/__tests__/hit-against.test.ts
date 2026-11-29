import { describe, expect, it, vi } from 'vitest';

import { D20, hit, mk } from './helpers';

import { ParticipantSide } from '@/lib/constants/battle';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import { reactToHit } from '@/lib/utils/battle/reaction/hit-against';
import type { ReactionApplied } from '@/lib/utils/battle/reaction/types';
import type { StaticEffect } from '@/types/abilities';

const armor5 = [
    { kind: 'modifyStat', stat: 'armor', flat: 5 },
] as unknown as StaticEffect[];

const flowWith = (react?: (...a: never[]) => ReactionApplied | undefined) => {
    const target = mk('wiz', ParticipantSide.ALLY);

    const foe = mk('foe', ParticipantSide.ENEMY);

    const crit = react
        ? (Object.assign(() => undefined, { react }) as unknown as CritPicker)
        : undefined;

    const flow: ActionFlow = {
        ps: [target, foe],
        messages: [],
        summons: [],
        ctx: { round: 1, rng: () => 0.5, rules: D20, crit },
    };

    return { flow, ac: target.combatStats.armorClass };
};

const args = (ac: number) => ({
    attackerId: 'foe',
    targetId: 'wiz',
    attackKind: hit().attackKind as never,
    total: ac + 2,
    defense: ac,
    fumble: false,
});

describe('reactToHit', () => {
    it('returns null without a react picker', () => {
        const { flow, ac } = flowWith();

        expect(reactToHit(flow, args(ac))).toBeNull();
    });

    it('returns null when nobody reacted', () => {
        const react = vi.fn(() => undefined);

        const { flow, ac } = flowWith(react);

        expect(reactToHit(flow, args(ac))).toBeNull();
        expect(react).toHaveBeenCalledTimes(1);
    });

    it('re-judges with the reactor modifiers and logs the turned miss', () => {
        const react = vi.fn(() => ({
            reacted: ['wiz'],
            modifiers: { wiz: armor5 },
        }));

        const { flow, ac } = flowWith(react);

        const r = reactToHit(flow, args(ac));

        expect(r).toEqual({ isHit: false, defense: ac + 5 });
        expect(flow.messages).toHaveLength(1);
    });
});

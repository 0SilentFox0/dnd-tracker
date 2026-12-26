import { describe, expect, it, vi } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { hasCondition } from '@/lib/utils/battle/conditions';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    runGrapple,
    runShove,
} from '@/systems/d20/rules/actions/grapple/actions';
import type { GrappleActionInput } from '@/systems/d20/rules/actions/grapple/types';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 10,
    rows: 5,
    background: null,
    opacity: 0.3,
};

const mk = (id: string, x: number, strength = 2, gridSize = 1) => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: { ...base.basicInfo, id, name: id },
        abilities: {
            ...base.abilities,
            modifiers: { ...base.abilities.modifiers, strength },
        },
        combatStats: { ...base.combatStats, gridSize },
        battleData: { ...base.battleData, position: { x, y: 0 } },
    } as BattleParticipant;
};

const strong = mk('a', 0, 9);

const input = (
    actor: BattleParticipant,
    target: BattleParticipant,
    over: Partial<GrappleActionInput> = {}
): GrappleActionInput => ({
    actor,
    targetId: target.basicInfo.id,
    participants: [actor, target],
    rules: {
        ...DEFAULT_RULES,
        actions: { ...DEFAULT_RULES.actions, enabled: true, variant: '2014' },
    },
    map,
    round: 1,
    rng: () => 0.5,
    ...over,
});

const rejects = (run: () => unknown, reason: string) =>
    expect(run).toThrow(
        expect.objectContaining({ message: `battleActions.reject.${reason}` })
    );

const keyOf = (message: unknown) => JSON.stringify(message);

describe('grapple and shove refusals roll no dice', () => {
    it.each([
        ['grapple', runGrapple],
        ['shove', (i: GrappleActionInput) => runShove({ ...i, mode: 'prone' })],
    ] as const)('%s: a target two sizes larger', (_, run) => {
        const rng = vi.fn(() => 0.5);

        rejects(
            () => run(input(strong, mk('t', 1, 2, 3), { rng })),
            'targetTooBig'
        );
        expect(rng).not.toHaveBeenCalled();
        expect(() => run(input(strong, mk('t', 1, 2, 2)))).not.toThrow();
    });

    it('grapple: a target this actor already holds, not one held by another', () => {
        const held = runGrapple(input(strong, mk('t', 1))).participants[1];

        rejects(() => runGrapple(input(strong, held)), 'alreadyGrappled');

        const other = mk('b', 2, 9);

        expect(
            hasCondition(
                runGrapple(input(other, held)).participants[1],
                'grappled'
            )
        ).toBe(true);
    });

    it('a target that left the battle', () => {
        rejects(
            () => runGrapple(input(strong, mk('t', 1), { targetId: 'gone' })),
            'targetMissing'
        );
    });

    it('push needs a map, prone does not', () => {
        const at = input(strong, mk('t', 1), { map: null });

        rejects(() => runShove({ ...at, mode: 'push' }), 'pushNeedsMap');
        expect(
            hasCondition(
                runShove({ ...at, mode: 'prone' }).participants[1],
                'prone'
            )
        ).toBe(true);
    });
});

describe('shove', () => {
    it.each(['prone', 'push'] as const)(
        'a lost contest changes nobody (%s)',
        (mode) => {
            const at = input(mk('a', 0), mk('t', 1));

            const out = runShove({ ...at, mode });

            expect(out.participants).toBe(at.participants);
            expect(keyOf(out.message)).toContain(
                'battleActions.grapple.shoveFail'
            );
        }
    );

    it('a target already prone gets no second effect', () => {
        const prone = runShove({
            ...input(strong, mk('t', 1)),
            mode: 'prone',
        }).participants[1];

        const at = input(strong, prone);

        expect(runShove({ ...at, mode: 'prone' }).participants).toBe(
            at.participants
        );
    });
});

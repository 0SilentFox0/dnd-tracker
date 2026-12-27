import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ActionContext } from '../run/handler-context';

import type { BattleParticipant } from '@/types/battle';

const mocks = vi.hoisted(() => ({
    baseMovement: vi.fn(() => 6),
    standUpCost: vi.fn(() => 3),
    rollCheck: vi.fn((_input?: unknown) => ({ total: 10 })),
    passivePerception: vi.fn(() => 12),
    runGrapple: vi.fn(),
    runShove: vi.fn(),
    runEscape: vi.fn(),
}));

vi.mock('@/lib/utils/battle/grid/movement/movement-budget', () => ({
    baseMovement: mocks.baseMovement,
    movePriced: () => false,
}));

vi.mock('@/systems/d20/rules/actions/availability', () => ({
    standUpCost: mocks.standUpCost,
}));

vi.mock('@/systems/d20/rules/checks/roll-check', () => ({
    rollCheck: mocks.rollCheck,
    passivePerception: mocks.passivePerception,
}));

vi.mock('@/systems/d20/rules/actions/grapple', () => ({
    runGrapple: mocks.runGrapple,
    runShove: mocks.runShove,
    runEscape: mocks.runEscape,
}));

// the d20 modules above are mocked, so no registry is installed here
vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    allConditionRestacks: () => [],
}));

let CORE_ACTION_HANDLERS: typeof import('@/systems/d20/rules/actions/run/handlers').CORE_ACTION_HANDLERS;

// the setup file may already have loaded the real graph, so import after the mocks
beforeAll(async () => {
    vi.resetModules();

    ({ CORE_ACTION_HANDLERS } = await import(
        '@/systems/d20/rules/actions/run/handlers'
    ));
});

const part = (
    id: string,
    side: string,
    over: { status?: string; battleData?: Record<string, unknown> } = {}
) =>
    ({
        basicInfo: { id, name: id.toUpperCase(), side },
        combatStats: { status: over.status ?? 'active' },
        battleData: { activeEffects: [], ...over.battleData },
        actionFlags: {},
    }) as unknown as BattleParticipant;

const done = vi.fn((icon: string, next: BattleParticipant, tail?: unknown) => ({
    participants: [next],
    messages: tail ? [tail] : [],
    icon,
}));

const ctxOf = (over: Partial<ActionContext> = {}) => {
    const actor = part('a', 'ally');

    return {
        actor,
        spent: actor,
        participants: [actor],
        map: null,
        round: 4,
        rules: {},
        rng: () => 0.5,
        name: 'Aria',
        actionName: 'Help',
        done,
        ...over,
    } as unknown as ActionContext;
};

const lastDone = () => ({
    icon: done.mock.calls.at(-1)![0],
    next: done.mock.calls.at(-1)![1] as BattleParticipant,
    tail: done.mock.calls.at(-1)![2] as
        | { message?: string; params?: Record<string, unknown> }
        | undefined,
});

beforeEach(() => {
    vi.clearAllMocks();
    mocks.baseMovement.mockReturnValue(6);
    mocks.standUpCost.mockReturnValue(3);
    mocks.rollCheck.mockReturnValue({ total: 10 });
    mocks.passivePerception.mockReturnValue(12);
});

describe('dash', () => {
    it('adds the base movement on top of the existing extra movement', () => {
        const spent = part('a', 'ally', { battleData: { extraMovement: 2 } });

        CORE_ACTION_HANDLERS.dash(ctxOf({ spent }), {
            action: 'dash',
            participantId: 'a',
        });

        const { icon, next, tail } = lastDone();

        expect(icon).toBe('🏃');
        expect(next.battleData.extraMovement).toBe(8);
        expect(JSON.stringify(tail)).toContain('"gained":6');
    });

    it('starts from zero and grants nothing when immobilised', () => {
        mocks.baseMovement.mockReturnValue(0);

        CORE_ACTION_HANDLERS.dash(ctxOf(), {
            action: 'dash',
            participantId: 'a',
        });

        expect(lastDone().next.battleData.extraMovement).toBe(0);
    });
});

describe('disengage and dodge', () => {
    it.each([
        ['disengage', '🛡', 'core:disengage:a'],
        ['dodge', '🌀', 'core:dodge:a'],
    ] as const)(
        '%s adds a timed buff to the actor',
        (key, icon, abilityKey) => {
            CORE_ACTION_HANDLERS[key](ctxOf(), {
                action: key,
                participantId: 'a',
            } as never);

            const { icon: got, next } = lastDone();

            expect(got).toBe(icon);
            expect(next.battleData.activeEffects).toHaveLength(1);
            expect(next.battleData.activeEffects[0].abilityKey).toBe(
                abilityKey
            );
        }
    );

    it('does not stack a repeated dodge', () => {
        const first = ctxOf();

        CORE_ACTION_HANDLERS.dodge(first, {
            action: 'dodge',
            participantId: 'a',
        });

        const once = lastDone().next;

        CORE_ACTION_HANDLERS.dodge(ctxOf({ spent: once, round: 5 }), {
            action: 'dodge',
            participantId: 'a',
        });

        expect(lastDone().next.battleData.activeEffects).toHaveLength(1);
    });
});

describe('help', () => {
    it('rejects when the target is not in the battle', () => {
        expect(() =>
            CORE_ACTION_HANDLERS.help(ctxOf(), {
                action: 'help',
                participantId: 'a',
                targetId: 'zzz',
            })
        ).toThrow();
    });

    it('gives the ally an attack-advantage effect sourced from the helper and keeps the spent actor', () => {
        const actor = part('a', 'ally');

        const spent = part('a', 'ally', { battleData: { movementUsed: 9 } });

        const ally = part('b', 'ally');

        const result = CORE_ACTION_HANDLERS.help(
            ctxOf({ actor, spent, participants: [actor, ally] }),
            { action: 'help', participantId: 'a', targetId: 'b' }
        );

        const [newActor, helped] = result.participants;

        expect(newActor.battleData.movementUsed).toBe(9);
        expect(helped.battleData.activeEffects).toHaveLength(1);
        expect(helped.battleData.activeEffects[0]).toMatchObject({
            abilityKey: 'core:help:a',
            consumeOn: 'attackAgainst',
            source: { participantId: 'a', name: 'Aria' },
        });
        expect(JSON.stringify(result.messages)).toContain('"target":"B"');
    });
});

describe('standUp', () => {
    it('removes prone and charges the stand-up cost to movement used', () => {
        const prone = {
            id: 'p',
            name: 'Prone',
            type: 'debuff',
            effects: [{ type: 'prone', value: 1 }],
        };

        const other = { id: 'o', name: 'Other', type: 'buff', effects: [] };

        const actor = part('a', 'ally', {
            battleData: { activeEffects: [prone, other], movementUsed: 1 },
        });

        CORE_ACTION_HANDLERS.standUp(ctxOf({ actor, spent: actor }), {
            action: 'standUp',
            participantId: 'a',
        });

        const { icon, next } = lastDone();

        expect(icon).toBe('🧍');
        expect(next.battleData.activeEffects.map((e) => e.id)).toEqual(['o']);
        expect(next.battleData.movementUsed).toBe(4);
        expect(mocks.standUpCost).toHaveBeenCalledWith(actor, {});
    });
});

describe('hide', () => {
    const run = (participants: BattleParticipant[]) => {
        const actor = participants[0];

        return CORE_ACTION_HANDLERS.hide(
            ctxOf({ actor, spent: actor, participants }),
            { action: 'hide', participantId: 'a' }
        );
    };

    it('becomes hidden when the stealth total meets the best enemy passive perception', () => {
        mocks.rollCheck.mockReturnValue({ total: 12 });

        run([part('a', 'ally'), part('e', 'enemy')]);

        const { next, tail } = lastDone();

        expect(next.battleData.activeEffects[0].abilityKey).toBe('core:hide:a');
        expect(tail?.message).toBe('battleActions.core.hideHidden');
        expect(tail?.params).toEqual({ total: 12, dc: 12 });
    });

    it('is spotted when the total is below the passive perception', () => {
        run([part('a', 'ally'), part('e', 'enemy')]);

        const { next, tail } = lastDone();

        expect(next.battleData.activeEffects).toHaveLength(0);
        expect(tail?.message).toBe('battleActions.core.hideSpotted');
        expect(tail?.params).toEqual({ total: 10, dc: 12 });
    });

    it('takes the highest DC among active enemies and ignores allies and the downed', () => {
        mocks.passivePerception.mockImplementation(
            ((p: BattleParticipant) =>
                ({ e1: 8, e2: 15, e3: 30, ally: 40 })[
                    p.basicInfo.id as 'e1'
                ]) as never
        );

        run([
            part('a', 'ally'),
            part('ally', 'ally'),
            part('e1', 'enemy'),
            part('e2', 'enemy'),
            part('e3', 'enemy', { status: 'unconscious' }),
        ]);

        expect(lastDone().tail?.params).toMatchObject({ dc: 15 });
    });

    it('always succeeds with DC 0 when no enemy is active', () => {
        mocks.rollCheck.mockReturnValue({ total: 0 });

        run([part('a', 'ally')]);

        expect(lastDone().tail?.message).toBe('battleActions.core.hideHidden');
        expect(lastDone().tail?.params).toMatchObject({ dc: 0 });
    });

    it('rolls a stealth check for the actor', () => {
        run([part('a', 'ally')]);

        expect(mocks.rollCheck.mock.calls[0][0]).toMatchObject({
            subject: { skill: 'stealth' },
        });
    });
});

describe('grapple, shove and escape', () => {
    const outcome = {
        participants: [part('x', 'ally')],
        message: 'msg',
    };

    it('grapple forwards the spent actor and target, and wraps the message', () => {
        mocks.runGrapple.mockReturnValue(outcome);

        const spent = part('a', 'ally', { battleData: { movementUsed: 1 } });

        const result = CORE_ACTION_HANDLERS.grapple(ctxOf({ spent }), {
            action: 'grapple',
            participantId: 'a',
            targetId: 't',
        });

        expect(mocks.runGrapple).toHaveBeenCalledWith(
            expect.objectContaining({
                actor: spent,
                targetId: 't',
                round: 4,
            })
        );
        expect(result).toEqual({
            participants: outcome.participants,
            messages: ['msg'],
        });
    });

    it('shove also forwards the mode', () => {
        mocks.runShove.mockReturnValue(outcome);

        CORE_ACTION_HANDLERS.shove(ctxOf(), {
            action: 'shove',
            participantId: 'a',
            targetId: 't',
            mode: 'prone',
        });

        expect(mocks.runShove).toHaveBeenCalledWith(
            expect.objectContaining({ targetId: 't', mode: 'prone' })
        );
    });

    it('escape needs no target and sees the spent actor in the participant list', () => {
        mocks.runEscape.mockReturnValue(outcome);

        const actor = part('a', 'ally');

        const spent = part('a', 'ally', { battleData: { movementUsed: 5 } });

        CORE_ACTION_HANDLERS.escape(
            ctxOf({ actor, spent, participants: [actor, part('b', 'enemy')] }),
            { action: 'escape', participantId: 'a' }
        );

        const input = mocks.runEscape.mock.calls[0][0];

        expect(input.actor).toBe(spent);
        expect(input.participants[0]).toBe(spent);
        expect(input.participants).toHaveLength(2);
    });
});

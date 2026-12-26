// @vitest-environment happy-dom
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CheckResultCard } from '../CheckResultCard';
import { CheckRollDialog } from '../CheckRollDialog';

import '@/lib/test/install-systems';
import { TURN_SKIP_MS } from '@/lib/utils/battle/flows';

const state = vi.hoisted(() => ({
    scene: undefined as unknown,
    pending: new Set<string>(),
}));

vi.mock('@/components/ui/responsive-dialog', () => ({
    ResponsiveDialog: ({
        title,
        children,
        footer,
    }: {
        title: React.ReactNode;
        children: React.ReactNode;
        footer?: React.ReactNode;
    }) => (
        <div role="dialog">
            <h2>{title}</h2>
            {children}
            {footer}
        </div>
    ),
}));
vi.mock('@/lib/hooks/battle', async () => ({
    ...(await vi.importActual('@/lib/hooks/battle/fx/useFreshChecks')),
    ...(await vi.importActual('@/lib/hooks/battle/turn/useCheckRoll')),
    useFxEnabled: () => ({ enabled: false }),
    useHudAllHidden: () => false,
}));
vi.mock('@/lib/hooks/battle/modes/useModeView', () => ({
    useModeView: () => ({ visible: () => true }),
}));
vi.mock('@/lib/hooks/battle/scene/context/useBattleScene', () => ({
    useBattleSceneData: () => state.scene,
    useBattleSceneActions: () => ({
        actions: { checkRoll: { mutate: vi.fn() } },
    }),
    useBattleSceneStatus: () => ({ pending: state.pending }),
}));

const scene = (battleData: object, log = 1) => ({
    viewer: { isDM: false, userId: 'u' },
    battle: {
        status: 'active',
        battleLog: Array.from({ length: log }),
        initiativeOrder: [
            {
                basicInfo: { id: 'h', name: 'Hero', controlledBy: 'u' },
                combatStats: { status: 'active', currentHp: 5 },
                battleData,
            },
        ],
    },
});

const rolled = (id: string, outcome: string, log: number) =>
    scene({ lastCheck: { id, outcome, sides: 10, die: 9 } }, log);

const title = (key: string) =>
    screen.queryByRole('heading', { name: `battle.checkRoll.${key}` });

async function result(outcome: string) {
    state.scene = scene({});

    const view = render(<CheckResultCard />);

    const show = async (log: number) => {
        state.scene = rolled('new', outcome, log);
        await act(async () => view.rerender(<CheckResultCard />));
    };

    await show(2);

    return show;
}

beforeEach(() => {
    state.pending = new Set();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('the screen of a courage check', () => {
    it('shows an extra turn until it is closed', async () => {
        await result('extraTurn');

        expect(title('extraTitle')).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: 'battle.checkRoll.toBattle' })
        );

        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('closes a panic by itself, without starting over on a scene update', async () => {
        vi.useFakeTimers();

        const show = await result('halt');

        await act(async () => vi.advanceTimersByTime(TURN_SKIP_MS - 1));
        await show(3);
        expect(title('haltTitle')).toBeTruthy();

        await act(async () => vi.advanceTimersByTime(1));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('disables every die while the roll is on its way', () => {
        state.pending = new Set(['checkRoll']);
        state.scene = scene({
            pendingChecks: [
                {
                    id: 'k',
                    abilityKey: 'a',
                    dice: '1d10',
                    bonus: 2,
                    atLeast: 11,
                    fallback: { name: 'Courage' },
                },
            ],
        });

        render(<CheckRollDialog />);

        const buttons = screen
            .getAllByRole('button')
            .filter(
                (b) => b.textContent !== 'battle.checkRoll.collapse'
            ) as HTMLButtonElement[];

        expect(buttons.length).toBeGreaterThanOrEqual(11);
        expect(buttons.every((b) => b.disabled)).toBe(true);
    });
});

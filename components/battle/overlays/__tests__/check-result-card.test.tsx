// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CheckResultCard } from '../CheckResultCard';

import type { LastCheck } from '@/types/battle/checks';

const state = vi.hoisted(() => ({ scene: undefined as unknown }));

vi.mock('@/components/ui/responsive-dialog', () => ({
    ResponsiveDialog: ({
        title,
        children,
    }: {
        title: React.ReactNode;
        children: React.ReactNode;
    }) => (
        <div role="dialog">
            <h2>{title}</h2>
            {children}
        </div>
    ),
}));
vi.mock('@/lib/hooks/battle', async () => ({
    ...(await vi.importActual('@/lib/hooks/battle/fx/useFreshChecks')),
    useFxEnabled: () => ({ enabled: false }),
}));
vi.mock('@/lib/hooks/battle/modes/useModeView', () => ({
    useModeView: () => ({ visible: () => true }),
}));
vi.mock('@/lib/hooks/battle/scene/context/useBattleScene', () => ({
    useBattleSceneData: () => state.scene,
}));

const scene = (lastCheck?: Partial<LastCheck>, log = 1) => ({
    battle: {
        battleLog: Array.from({ length: log }),
        initiativeOrder: [
            {
                basicInfo: { id: 'o', name: 'Orc' },
                battleData: {
                    ...(lastCheck && {
                        lastCheck: { sides: 10, die: 9, ...lastCheck },
                    }),
                },
            },
        ],
    },
});

const show = async (view: ReturnType<typeof render>, next: unknown) => {
    state.scene = next;
    await act(async () => view.rerender(<CheckResultCard />));
};

beforeEach(() => {
    state.scene = scene({ id: 'old', outcome: 'extraTurn' });
});

afterEach(cleanup);

describe('CheckResultCard', () => {
    it('plays a new roll, not the one of the first load', async () => {
        const view = render(<CheckResultCard />);

        expect(screen.queryByRole('dialog')).toBeNull();

        await show(view, scene({ id: 'new', outcome: 'halt' }, 2));

        expect(
            screen.getByRole('heading', { name: 'battle.checkRoll.haltTitle' })
        ).toBeTruthy();
        expect(screen.getByText('9')).toBeTruthy();
    });

    it('stays silent on a rollback and on a check that changed nothing', async () => {
        const view = render(<CheckResultCard />);

        await show(view, scene({ id: 'earlier', outcome: 'halt' }, 0));
        await show(view, scene({ id: 'plain', outcome: 'none' }, 1));

        expect(screen.queryByRole('dialog')).toBeNull();
    });
});

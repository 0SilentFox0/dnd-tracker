// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuestDetails } from '../QuestDetails';

import type { QuestView } from '@/types/quests';

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));

const quest = (status: QuestView['status']): QuestView => ({
    id: 'q1',
    title: 'T',
    description: '',
    kind: 'main',
    status,
    visible: true,
    notes: '',
    reward: '',
    tracked: false,
    marker: null,
    objectives: [],
});

function setup(status: QuestView['status'], isDM: boolean) {
    const actions = {
        edit: vi.fn(),
        track: vi.fn(),
        setStatus: vi.fn(),
        pending: false,
    };

    render(
        <QuestDetails
            quest={quest(status)}
            campaignId="c"
            isDM={isDM}
            actions={actions}
        />
    );

    return actions;
}

describe('QuestDetails status actions', () => {
    afterEach(cleanup);

    it('DM on active quest completes or fails it', () => {
        const actions = setup('active', true);

        fireEvent.click(screen.getByText('markCompleted'));
        fireEvent.click(screen.getByText('markFailed'));

        expect(actions.setStatus.mock.calls).toEqual([
            ['completed'],
            ['failed'],
        ]);
        expect(screen.queryByText('markActive')).toBeNull();
    });

    it.each(['completed', 'failed'] as const)(
        'DM on %s quest returns it to active',
        (status) => {
            const actions = setup(status, true);

            fireEvent.click(screen.getByText('markActive'));

            expect(actions.setStatus).toHaveBeenCalledWith('active');
            expect(screen.queryByText('markCompleted')).toBeNull();
        }
    );

    it('player sees no status buttons', () => {
        setup('active', false);

        expect(screen.queryByText('markCompleted')).toBeNull();
        expect(screen.queryByText('markFailed')).toBeNull();
        expect(screen.queryByText('markActive')).toBeNull();
    });
});

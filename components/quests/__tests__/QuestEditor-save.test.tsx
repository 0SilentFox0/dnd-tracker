// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { QuestEditor } from '../QuestEditor';

import type { QuestView } from '@/types/campaign/quests';

const { save, remove, confirm } = vi.hoisted(() => ({
    save: vi.fn(),
    remove: vi.fn(),
    confirm: vi.fn(),
}));

vi.mock('@/lib/hooks/common', () => ({
    useGuardedClose: (_dirty: boolean, close: () => void) => close,
    useConfirm: () => confirm,
    useIsMobile: () => false,
}));
vi.mock('@/lib/hooks/quests', () => ({
    useQuestActions: () => ({
        save: { isPending: false, error: null, mutateAsync: save },
        remove: { isPending: false, error: null, mutateAsync: remove },
    }),
}));
vi.mock('@/components/world/nav/MarkerPickerDialog', () => ({
    MarkerPickerDialog: ({
        open,
        onPick,
    }: {
        open: boolean;
        onPick: (ref: { markerId: string }) => void;
    }) =>
        open ? (
            <button type="button" onClick={() => onPick({ markerId: 'm2' })}>
                marker-m2
            </button>
        ) : null,
}));

const quest: QuestView = {
    id: 'q1',
    title: 'Old',
    description: 'D',
    kind: 'side',
    status: 'failed',
    visible: false,
    notes: 'N',
    reward: 'R',
    tracked: true,
    marker: { id: 'm1', mapId: 'map', name: 'Mill' },
    objectives: [
        {
            hidden: false,
            id: 'o1',
            title: 'First',
            completed: true,
            failed: false,
            visible: true,
        },
        { hidden: true },
        {
            hidden: false,
            id: 'o2',
            title: 'Second',
            completed: false,
            failed: false,
            visible: false,
        },
    ],
};

const button = (name: string) => screen.getByRole('button', { name });

const submit = () =>
    fireEvent.submit(document.getElementById('quest-editor') as HTMLElement);

const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
    save.mockResolvedValue({});
    remove.mockResolvedValue({});
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('QuestEditor save', () => {
    it('starts a new quest from the defaults', async () => {
        const onClose = vi.fn();

        render(<QuestEditor campaignId="c" onClose={onClose} />);
        expect(screen.queryByRole('button', { name: 'quests.delete' })).toBe(
            null
        );
        type('quests.name', 'New');
        submit();

        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(save).toHaveBeenCalledWith({
            id: undefined,
            data: {
                title: 'New',
                description: '',
                kind: 'main',
                status: 'active',
                visible: false,
                notes: '',
                reward: '',
                markerId: null,
                objectives: [],
            },
        });
    });

    it('sends every edited field and only the objectives that are shown', async () => {
        render(<QuestEditor campaignId="c" quest={quest} onClose={vi.fn()} />);
        type('quests.name', 'Title');
        type('quests.description', 'About');
        type('quests.notes', 'Secret');
        type('quests.reward', 'Gold');
        fireEvent.click(document.getElementById('quest-visible')!);
        type('quests.objective 2', 'Second, longer');
        fireEvent.click(document.getElementById('objective-visible-1')!);
        fireEvent.click(document.getElementById('objective-failed-0')!);
        fireEvent.click(button('quests.addObjective'));
        type('quests.objective 3', 'Third');
        submit();

        await waitFor(() => expect(save).toHaveBeenCalled());
        expect(save).toHaveBeenCalledWith({
            id: 'q1',
            data: {
                title: 'Title',
                description: 'About',
                visible: true,
                notes: 'Secret',
                reward: 'Gold',
                objectives: [
                    {
                        title: 'First',
                        completed: false,
                        failed: true,
                        visible: true,
                    },
                    {
                        title: 'Second, longer',
                        completed: false,
                        failed: false,
                        visible: true,
                    },
                    {
                        title: 'Third',
                        completed: false,
                        failed: false,
                        visible: false,
                    },
                ],
            },
        });
    });

    it('clears and picks the marker, removes an objective', async () => {
        render(<QuestEditor campaignId="c" quest={quest} onClose={vi.fn()} />);
        fireEvent.click(button('quests.clearMarker'));
        expect(
            screen.queryByRole('button', { name: 'quests.clearMarker' })
        ).toBe(null);
        fireEvent.click(button('quests.pickMarker'));
        fireEvent.click(screen.getByText('marker-m2'));
        expect(screen.queryByText('marker-m2')).toBe(null);
        fireEvent.click(
            screen.getAllByRole('button', { name: 'quests.remove' })[0]
        );
        submit();

        await waitFor(() => expect(save).toHaveBeenCalled());
        expect(save.mock.calls[0][0].data).toMatchObject({
            markerId: 'm2',
            objectives: [{ title: 'Second' }],
        });
    });

    it('leaves untouched fields to whoever changed them meanwhile', async () => {
        render(<QuestEditor campaignId="c" quest={quest} onClose={vi.fn()} />);
        type('quests.name', 'Title');
        submit();

        await waitFor(() => expect(save).toHaveBeenCalled());
        expect(save).toHaveBeenCalledWith({
            id: 'q1',
            data: { title: 'Title' },
        });
    });

    it('closes an untouched quest without a request', async () => {
        const onClose = vi.fn();

        render(<QuestEditor campaignId="c" quest={quest} onClose={onClose} />);
        submit();

        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(save).not.toHaveBeenCalled();
    });

    it('stays open when the save fails', async () => {
        const onClose = vi.fn();

        save.mockRejectedValue(new Error('no'));
        render(<QuestEditor campaignId="c" quest={quest} onClose={onClose} />);
        type('quests.name', 'Title');
        submit();

        await waitFor(() => expect(save).toHaveBeenCalled());
        await Promise.resolve();
        expect(onClose).not.toHaveBeenCalled();
    });

    it('deletes through the question', async () => {
        const onClose = vi.fn();

        confirm.mockImplementation(
            async ({ onConfirm }: { onConfirm: () => Promise<unknown> }) => {
                await onConfirm();

                return true;
            }
        );
        render(<QuestEditor campaignId="c" quest={quest} onClose={onClose} />);
        fireEvent.click(button('quests.delete'));

        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(remove).toHaveBeenCalledWith('q1');
    });
});

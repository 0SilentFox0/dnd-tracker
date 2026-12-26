// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuestEditor } from '../QuestEditor';

import type { QuestView } from '@/types/campaign/quests';

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));
vi.mock('@/lib/hooks/common', () => ({
    useGuardedClose: (_dirty: boolean, close: () => void) => close,
    useConfirm: () => vi.fn(),
    useIsMobile: () => false,
}));
vi.mock('@/lib/hooks/quests', () => ({
    useQuestActions: () => ({
        save: { isPending: false, mutate: vi.fn() },
        remove: { isPending: false, mutate: vi.fn() },
    }),
}));
vi.mock('@/components/world/nav/MarkerPickerDialog', () => ({
    MarkerPickerDialog: () => null,
}));

const quest: QuestView = {
    id: 'q1',
    title: 'T',
    description: '',
    kind: 'main',
    status: 'active',
    visible: true,
    notes: '',
    reward: '',
    tracked: false,
    marker: null,
    objectives: [
        {
            hidden: false,
            id: 'o1',
            title: 'Obj',
            completed: true,
            failed: false,
            visible: true,
        },
    ],
};

afterEach(cleanup);

describe('QuestEditor objective failed toggle', () => {
    it('is mutually exclusive with done', () => {
        render(<QuestEditor campaignId="c" quest={quest} onClose={vi.fn()} />);

        const done = document.getElementById('objective-done-0')!;

        const failed = document.getElementById('objective-failed-0')!;

        expect(done.getAttribute('aria-checked')).toBe('true');
        expect(failed.getAttribute('aria-checked')).toBe('false');

        fireEvent.click(failed);

        expect(failed.getAttribute('aria-checked')).toBe('true');
        expect(done.getAttribute('aria-checked')).toBe('false');

        fireEvent.click(done);

        expect(done.getAttribute('aria-checked')).toBe('true');
        expect(failed.getAttribute('aria-checked')).toBe('false');
        expect(screen.getAllByText('failed').length).toBeGreaterThan(0);
    });
});

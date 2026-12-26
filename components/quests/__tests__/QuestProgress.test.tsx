// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuestProgress } from '../QuestProgress';

import type { QuestView } from '@/types/campaign/quests';

vi.mock('next-intl', () => ({
    useTranslations: () => (k: string, v: { done: number; total: number }) =>
        `${k} ${v.done}/${v.total}`,
}));

afterEach(cleanup);

describe('QuestProgress', () => {
    it('reaches 100% when the only open objective failed', () => {
        const obj = (completed: boolean, failed: boolean) => ({
            hidden: false as const,
            id: String(Math.random()),
            title: 'x',
            completed,
            failed,
            visible: true,
        });

        const quest = {
            objectives: [obj(true, false), obj(false, true)],
        } as QuestView;

        const { container } = render(<QuestProgress quest={quest} />);

        expect(screen.getByText('progress 1/1')).toBeTruthy();
        expect(
            (container.querySelector('[style]') as HTMLElement).style.width
        ).toBe('100%');
    });
});

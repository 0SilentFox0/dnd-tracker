// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DraftRegenerateBar } from '../DraftRegenerateBar';
import { DraftStoryQuestion } from '../DraftStoryQuestion';

afterEach(cleanup);

const make = (o: { ai?: boolean; pending?: boolean; goals?: object[] }) => {
    const set = vi.fn();

    const generate = {
        portrait: vi.fn(),
        backstory: vi.fn(),
        canPortrait: true,
        all: vi.fn(),
        name: vi.fn(),
        scores: vi.fn(),
    };

    const ai = {
        available: o.ai ?? false,
        isPending: o.pending ?? false,
        run: vi.fn(),
        avatar: { available: false, isPending: false, run: vi.fn() },
    };

    const draft = {
        form: { values: { name: 'A', race: 'r' }, set: vi.fn() },
        generate,
        ai,
        reveal: { rolling: false, settled: new Set<string>(), display: {} },
    };

    const story = {
        quiz: {
            answers: {},
            blocks: [],
            set: vi.fn(),
            roll: vi.fn(),
            rollAll: vi.fn(),
            shown: () => '',
            leave: vi.fn(),
        },
        identity: {
            values: { goals: o.goals },
            set,
            quiz: { truncated: false, canReplace: false, replace: vi.fn() },
        },
    };

    const show = () =>
        render(
            <DraftStoryQuestion
                draft={draft as never}
                story={story as never}
            />
        );

    return { show, set, generate, ai };
};

const button = (name: string) =>
    screen.getByRole<HTMLButtonElement>('button', { name });

describe('story question of a draft', () => {
    it('biography buttons call generate.backstory and ai.run', () => {
        const { show, generate, ai } = make({ ai: true });

        show();
        fireEvent.click(button('characterQuiz.player.generateBackstory'));
        fireEvent.click(button('characters.draft.aiBackstory'));

        expect(generate.backstory).toHaveBeenCalled();
        expect(ai.run).toHaveBeenCalled();
    });

    it('shows the pending label while the AI runs', () => {
        make({ ai: true, pending: true }).show();

        expect(button('characters.draft.aiBackstoryPending').disabled).toBe(
            true
        );
    });

    it('removing a goal sets the remaining goals', () => {
        const goals = [
            { kind: 'main', text: 'one' },
            { kind: 'secret', text: 'two' },
        ];

        const { show, set } = make({ goals });

        show();
        fireEvent.click(
            screen.getAllByRole('button', {
                name: 'characters.draft.removeGoal',
            })[0]
        );

        expect(set).toHaveBeenCalledWith({ goals: [goals[1]] });
    });

    it('regenerate bar has no AI button', () => {
        const { generate } = make({ ai: true });

        render(<DraftRegenerateBar generate={generate as never} busy={false} />);

        expect(screen.getAllByRole('button')).toHaveLength(1);
    });
});

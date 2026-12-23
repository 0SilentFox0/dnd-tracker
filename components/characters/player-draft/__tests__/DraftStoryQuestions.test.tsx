// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DraftBiographyQuestion } from '../DraftBiographyQuestion';
import { DraftGoalsQuestion } from '../DraftGoalsQuestion';
import { DraftPortraitQuestion } from '../DraftPortraitQuestion';
import { DraftRegenerateBar } from '../DraftRegenerateBar';

vi.mock('@/components/common/fields/ImageUpload', () => ({
    ImageUpload: () => <div data-testid="upload" />,
}));

afterEach(cleanup);

const make = (o: {
    values?: Record<string, unknown>;
    avatar?: boolean;
    ai?: boolean;
    pending?: boolean;
}) => {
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
        avatar: {
            available: o.avatar ?? false,
            isPending: false,
            run: vi.fn(),
        },
    };

    const draft = {
        form: { values: o.values ?? {}, set },
        generate,
        ai,
        reveal: { rolling: false, settled: new Set<string>(), display: {} },
    };

    return { draft, set, generate, ai };
};

describe('story questions', () => {
    it('hides the AI avatar button when unavailable', () => {
        const { draft } = make({ avatar: false });

        render(<DraftPortraitQuestion draft={draft as never} />);

        expect(screen.queryByText('characters.draft.aiAvatar')).toBeNull();
        expect(screen.getAllByRole('button')).toHaveLength(1);
    });

    it('disables the AI avatar button without a race', () => {
        const { draft } = make({ avatar: true, values: { name: 'A' } });

        render(<DraftPortraitQuestion draft={draft as never} />);

        const buttons = screen.getAllByRole('button');

        expect(buttons).toHaveLength(2);
        expect((buttons[1] as HTMLButtonElement).disabled).toBe(true);
    });

    it('another portrait calls generate.portrait', () => {
        const { draft, generate } = make({});

        render(<DraftPortraitQuestion draft={draft as never} />);
        fireEvent.click(screen.getAllByRole('button')[0]);

        expect(generate.portrait).toHaveBeenCalled();
    });

    it('biography buttons call generate.backstory and ai.run', () => {
        const { draft, generate, ai } = make({
            ai: true,
            values: { name: 'A', race: 'r' },
        });

        render(<DraftBiographyQuestion draft={draft as never} />);

        const buttons = screen.getAllByRole('button');

        fireEvent.click(buttons[0]);
        fireEvent.click(buttons[1]);

        expect(generate.backstory).toHaveBeenCalled();
        expect(ai.run).toHaveBeenCalled();
    });

    it('shows the pending label while the AI runs', () => {
        const { draft } = make({
            ai: true,
            pending: true,
            values: { name: 'A', race: 'r' },
        });

        render(<DraftBiographyQuestion draft={draft as never} />);

        const buttons = screen.getAllByRole('button');

        expect((buttons[1] as HTMLButtonElement).disabled).toBe(true);
        expect(buttons[1].textContent).toBe(
            'characters.draft.aiBackstoryPending'
        );
    });

    it('removing a goal sets the remaining goals', () => {
        const goals = [
            { kind: 'a', text: 'one' },
            { kind: 'b', text: 'two' },
        ];

        const { draft, set } = make({ values: { goals } });

        render(<DraftGoalsQuestion form={draft.form as never} />);
        fireEvent.click(screen.getAllByRole('button')[0]);

        expect(set).toHaveBeenCalledWith('goals', [goals[1]]);
    });

    it('regenerate bar has no AI button', () => {
        const { generate } = make({ ai: true });

        render(<DraftRegenerateBar generate={generate as never} busy={false} />);

        expect(screen.getAllByRole('button')).toHaveLength(1);
    });
});

// @vitest-environment happy-dom
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuizBackgroundCreate } from '../QuizBackgroundCreate';
import { QuizBackgroundQuestion } from '../QuizBackgroundQuestion';

import { empty, refs } from '@/systems/d20/__tests__/rules/choices/fixtures';
import { createBackground, getBackgrounds } from '@/systems/d20/api/backgrounds';
import { useBackgrounds } from '@/systems/d20/hooks/backgrounds';
import { useQuizBackground } from '@/systems/d20/hooks/hero';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import type { ChoicesState } from '@/systems/d20/types/choices';

vi.mock('@/systems/d20/api/backgrounds', () => ({
    createBackground: vi.fn(),
    getBackgrounds: vi.fn(),
}));

afterEach(cleanup);

const bg = (id: string, name: string): BackgroundData => ({
    id,
    name,
    icon: null,
    description: null,
    choices: [],
    skillProficiencies: [],
    toolProficiencies: [],
    originFeatId: null,
    equipmentText: null,
});

function Harness() {
    const [data, set] = useState<ChoicesState>(empty);

    const { data: list = [] } = useBackgrounds('c1');

    const background = useQuizBackground(
        {
            ...refs,
            ready: true,
            feats: [],
            spells: [],
            backgroundsById: Object.fromEntries(list.map((b) => [b.id, b])),
        },
        { data, set }
    );

    // inside a form Radix renders the hidden native select that may reset the value
    return (
        <form>
            <QuizBackgroundQuestion
                background={background}
                action={
                    <QuizBackgroundCreate
                        campaignId="c1"
                        onCreated={background.pick}
                    />
                }
            />
        </form>
    );
}

describe('QuizBackgroundCreate', () => {
    it('adds a background to the campaign and picks it for the hero', async () => {
        vi.mocked(getBackgrounds)
            .mockResolvedValueOnce([bg('old', 'Old')])
            .mockResolvedValue([bg('old', 'Old'), bg('new', 'Sage')]);
        vi.mocked(createBackground).mockResolvedValue(bg('new', 'Sage'));

        render(
            <QueryClientProvider client={new QueryClient()}>
                <Harness />
            </QueryClientProvider>
        );

        fireEvent.click(
            await screen.findByRole('button', {
                name: 'characterQuiz.q.background.create',
            })
        );
        fireEvent.change(
            await screen.findByLabelText('backgrounds.form.name'),
            { target: { value: 'Sage' } }
        );
        fireEvent.click(screen.getByText('backgrounds.create.submit'));

        await waitFor(() =>
            expect(screen.getByRole('combobox').textContent).toContain('Sage')
        );
    });
});

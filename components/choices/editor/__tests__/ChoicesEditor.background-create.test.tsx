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

import { ChoicesEditor } from '@/components/choices/editor/ChoicesEditor';
import { createBackground, getBackgrounds } from '@/lib/api/backgrounds';
import { useBackgrounds } from '@/lib/hooks/backgrounds';
import {
    empty,
    featsById,
    refs,
    scores,
    sorcerer,
    spells,
} from '@/lib/utils/characters/choices/__tests__/fixtures';
import type { BackgroundData } from '@/types/backgrounds';
import type { ChoicesState } from '@/types/choices';

vi.mock('@/lib/api/backgrounds', () => ({
    createBackground: vi.fn(),
    getBackgrounds: vi.fn(),
}));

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
    const [data, set] = useState<ChoicesState>({
        ...empty,
        classes: [{ classId: sorcerer.id, level: 1 }],
    });

    const { data: list = [] } = useBackgrounds('c1');

    return (
        <ChoicesEditor
            state={{ data, set }}
            refs={{
                ...refs,
                ready: true,
                feats: Object.values(featsById),
                spells,
                backgroundsById: Object.fromEntries(list.map((b) => [b.id, b])),
            }}
            hero={{ level: 1, scores, skills: {}, classMode: true }}
            creation={{ createBackground: { campaignId: 'c1' } }}
        />
    );
}

const run = async (refetched: BackgroundData[]) => {
    vi.mocked(getBackgrounds)
        .mockResolvedValueOnce([bg('old', 'Old')])
        .mockResolvedValue(refetched);

    vi.mocked(createBackground).mockResolvedValue(bg('new', 'Sage'));

    render(
        <QueryClientProvider client={new QueryClient()}>
            <Harness />
        </QueryClientProvider>
    );

    await screen.findByRole('combobox', { name: 'choices.editor.background' });

    fireEvent.click(
        screen.getByText('choices.wizard.background.custom.button')
    );

    fireEvent.change(await screen.findByLabelText('backgrounds.form.name'), {
        target: { value: 'Sage' },
    });

    fireEvent.click(screen.getByText('backgrounds.create.submit'));
};

describe('ChoicesEditor custom background', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it.each([
        ['the refetch already has it', [bg('old', 'Old'), bg('new', 'Sage')]],
        ['the refetch is stale', [bg('old', 'Old')]],
    ])('selects the created background when %s', async (_n, refetched) => {
        await run(refetched);

        await waitFor(() =>
            expect(
                screen.getByRole('combobox', {
                    name: 'choices.editor.background',
                }).textContent
            ).toContain('Sage')
        );
    });
});

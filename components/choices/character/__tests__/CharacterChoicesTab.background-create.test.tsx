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

import { CharacterChoicesTab } from '@/components/choices/character/CharacterChoicesTab';
import { HudForm } from '@/components/hud/form';
import { createBackground, getBackgrounds } from '@/lib/api/backgrounds';
import { getClasses } from '@/lib/api/classes';
import { getFeats } from '@/lib/api/feats';
import { getRaces } from '@/lib/api/races';
import { getSpellRefs } from '@/lib/api/spells';
import { useChoiceRefs } from '@/lib/hooks/characters';
import {
    sorcerer,
    spells,
} from '@/lib/utils/characters/choices/__tests__/fixtures';
import { defaultCharacterFormData } from '@/lib/utils/characters/form/defaults';
import type { BackgroundData } from '@/types/backgrounds';
import type { CharacterFormData } from '@/types/characters';

vi.mock('@/lib/api/backgrounds', () => ({
    createBackground: vi.fn(),
    getBackgrounds: vi.fn(),
}));
vi.mock('@/lib/api/races', () => ({ getRaces: vi.fn() }));
vi.mock('@/lib/api/classes', () => ({ getClasses: vi.fn() }));
vi.mock('@/lib/api/feats', () => ({ getFeats: vi.fn() }));
vi.mock('@/lib/api/spells', () => ({ getSpellRefs: vi.fn() }));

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

const onSubmit = vi.fn();

function Harness() {
    const [data, set] = useState<CharacterFormData>({
        ...defaultCharacterFormData,
        basicInfo: {
            ...defaultCharacterFormData.basicInfo,
            race: 'Elf',
            classes: [{ classId: sorcerer.id, level: 1 }],
        },
    });

    useChoiceRefs('c1', data.basicInfo.race);

    return (
        <HudForm
            id="f"
            onSubmit={onSubmit}
            tabs={[
                {
                    id: 'choices',
                    label: 'Choices',
                    content: (
                        <CharacterChoicesTab
                            campaignId="c1"
                            form={{ data, set }}
                            classesEnabled
                            canCreateBackground
                        />
                    ),
                },
            ]}
        />
    );
}

describe('CharacterChoicesTab custom background (real refs and hooks)', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it.each([
        ['the refetch has it', [bg('old', 'Old'), bg('new', 'Sage')]],
        ['the refetch is stale', [bg('old', 'Old')]],
    ])('selects the created background when %s', async (_n, refetched) => {
        vi.mocked(getBackgrounds)
            .mockResolvedValueOnce([bg('old', 'Old')])
            .mockResolvedValue(refetched);
        vi.mocked(getRaces).mockResolvedValue([]);
        vi.mocked(getClasses).mockResolvedValue([sorcerer]);
        vi.mocked(getFeats).mockResolvedValue([]);
        vi.mocked(getSpellRefs).mockResolvedValue(spells);
        vi.mocked(createBackground).mockResolvedValue(bg('new', 'Sage'));

        render(
            <QueryClientProvider client={new QueryClient()}>
                <Harness />
            </QueryClientProvider>
        );

        await screen.findByRole('combobox', {
            name: 'choices.editor.background',
        });

        fireEvent.click(
            screen.getByText('choices.wizard.background.custom.button')
        );

        fireEvent.change(
            await screen.findByLabelText('backgrounds.form.name'),
            { target: { value: 'Sage' } }
        );

        fireEvent.click(screen.getByText('backgrounds.create.submit'));

        await waitFor(() =>
            expect(
                screen.getByRole('combobox', {
                    name: 'choices.editor.background',
                }).textContent
            ).toContain('Sage')
        );
    });
});

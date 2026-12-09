// @vitest-environment happy-dom
import { useState } from 'react';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CharacterChoicesTab } from '@/components/choices/character/CharacterChoicesTab';
import {
    featsById,
    refs,
    sorcerer,
    spells,
} from '@/lib/utils/characters/choices/__tests__/fixtures';
import { defaultCharacterFormData } from '@/lib/utils/characters/form/defaults';
import type { CharacterFormData } from '@/types/characters';

vi.mock('@/lib/hooks/characters', () => ({
    useChoiceRefs: () => ({
        ...refs,
        ready: true,
        feats: Object.values(featsById),
        spells,
    }),
}));

vi.mock('@/components/choices/picker/CustomBackgroundDialog', () => ({
    CustomBackgroundDialog: ({
        open,
        onCreated,
    }: {
        open: boolean;
        onCreated: (b: object) => void;
    }) =>
        open ? (
            <button
                onClick={() =>
                    onCreated({
                        id: 'new-bg',
                        name: 'New',
                        description: null,
                        choices: [],
                        skillProficiencies: [],
                        toolProficiencies: [],
                        originFeatId: null,
                        equipmentText: null,
                    })
                }
            >
                dialog-create
            </button>
        ) : null,
}));

function Harness({ canCreateBackground }: { canCreateBackground?: boolean }) {
    const [data, set] = useState<CharacterFormData>({
        ...defaultCharacterFormData,
        basicInfo: {
            ...defaultCharacterFormData.basicInfo,
            race: 'Elf',
            classes: [{ classId: sorcerer.id, level: 1 }],
        },
    });

    return (
        <>
            <CharacterChoicesTab
                campaignId="c1"
                form={{ data, set }}
                classesEnabled
                canCreateBackground={canCreateBackground}
            />
            <output data-testid="json">
                {JSON.stringify({
                    choices: data.choices,
                    classes: data.basicInfo.classes,
                    backgroundId: data.choices?.backgroundId,
                })}
            </output>
        </>
    );
}

describe('CharacterChoicesTab', () => {
    afterEach(cleanup);

    it('writes race picks and the origin feat into formData.choices, class picks into basicInfo.classes', () => {
        render(<Harness />);

        fireEvent.click(screen.getByRole('checkbox', { name: /Wood Elf/ }));
        fireEvent.click(screen.getByRole('radio', { name: /Alert/ }));
        fireEvent.click(screen.getByRole('checkbox', { name: /Fire Bolt/ }));

        const out = JSON.parse(screen.getByTestId('json').textContent ?? '{}');

        expect(out.choices).toEqual({
            raceChoices: { 'elven-lineage': [{ id: 'wood-elf' }] },
            feats: [{ id: 'f-alert', source: 'origin' }],
        });
        expect(out.classes).toEqual([
            {
                classId: sorcerer.id,
                level: 1,
                choices: { cantrips: [{ id: 'sp-firebolt' }] },
            },
        ]);
    });

    it('offers a custom background to the DM and selects the created one', async () => {
        render(<Harness canCreateBackground />);

        fireEvent.click(
            screen.getByText('choices.wizard.background.custom.button')
        );
        fireEvent.click(screen.getByText('dialog-create'));

        await waitFor(() =>
            expect(
                JSON.parse(screen.getByTestId('json').textContent ?? '{}')
                    .choices.backgroundId
            ).toBe('new-bg')
        );
    });

    it('does not offer it by default (player draft)', () => {
        render(<Harness />);

        expect(
            screen.queryByText('choices.wizard.background.custom.button')
        ).toBeNull();
    });
});

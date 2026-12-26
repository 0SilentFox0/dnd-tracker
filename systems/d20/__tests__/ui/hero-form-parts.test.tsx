// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { FeatFormChoicesProps } from '@/components/systems/types';
import type { Choice, FeatFormData } from '@/systems/d20/types/choices';
import { FeatChoices } from '@/systems/d20/ui/hero/feat/FeatChoices';
import { RaceChoices } from '@/systems/d20/ui/hero/race/RaceChoices';
import { RaceSpellSlots } from '@/systems/d20/ui/hero/race/RaceSpellSlots';
import type { RaceFormData } from '@/types/content/races';

vi.mock('@/systems/d20/ui/hero/choices/editor/ChoiceListEditor', () => ({
    ChoiceListEditor: (p: {
        owner: string;
        value: Choice[];
        onChange: (next: Choice[]) => void;
    }) => (
        <button
            type="button"
            onClick={() => p.onChange([{ id: 'c' } as Choice])}
        >
            {p.owner}:{p.value.length}
        </button>
    ),
}));

const race: RaceFormData = {
    name: 'Elf',
    availableSkills: [],
    disabledSkills: [],
    abilities: [],
    spellSlotProgression: [{ level: 1, slots: 2 }],
};

const feat = { name: 'Grappler', choices: [] } as unknown as FeatFormData;

function RaceHost({ Part }: { Part: 'slots' | 'choices' }) {
    const [data, set] = useState(race);

    const props = { campaignId: 'c1', form: { data, set } };

    return (
        <>
            {Part === 'slots' ? (
                <RaceSpellSlots {...props} />
            ) : (
                <RaceChoices {...props} onValidityChange={vi.fn()} />
            )}
            <output>{JSON.stringify(data)}</output>
        </>
    );
}

function FeatHost() {
    const [data, set] = useState(feat);

    return (
        <FeatChoices
            campaignId="c1"
            form={{ data, set: set as FeatFormChoicesProps['form']['set'] }}
            onValidityChange={vi.fn()}
        />
    );
}

const saved = (): RaceFormData =>
    JSON.parse(document.querySelector('output')!.textContent!);

describe('d20 parts of the race and feat forms', () => {
    afterEach(cleanup);

    it('spell slots update a known level and add a new one', () => {
        render(<RaceHost Part="slots" />);

        const inputs = screen.getAllByRole('textbox');

        expect(inputs).toHaveLength(5);
        expect(inputs[0]).toHaveValue('2');

        fireEvent.change(inputs[0], { target: { value: '3' } });
        fireEvent.change(inputs[1], { target: { value: '-1' } });

        expect(saved().spellSlotProgression).toEqual([
            { level: 1, slots: 3 },
            { level: 2, slots: 0 },
        ]);
    });

    it('the choice lists know their owner and keep the rest of the form', () => {
        render(<RaceHost Part="choices" />);
        fireEvent.click(screen.getByRole('button', { name: 'race:0' }));

        expect(screen.getByRole('button', { name: 'race:1' })).toBeTruthy();
        expect(saved().name).toBe('Elf');
        cleanup();

        render(<FeatHost />);
        fireEvent.click(screen.getByRole('button', { name: 'feat:0' }));

        expect(screen.getByRole('button', { name: 'feat:1' })).toBeTruthy();
    });
});

// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ChoiceOption } from '@/systems/d20/types/choices';
import { ChoiceOptionsEditor } from '@/systems/d20/ui/hero/choices/editor/ChoiceOptionsEditor';

vi.mock('@/components/abilities', () => ({ AbilityListEditor: () => null }));
vi.mock('@/lib/hooks/spells', () => ({ useSpellRefs: () => ({ data: [] }) }));

const START: ChoiceOption[] = [
    { id: 'flame', name: 'Flame', abilities: [] },
    { id: 'blaze', name: 'Blaze', abilities: [], requires: ['flame'] },
];

const stored: { options: ChoiceOption[] } = { options: START };

function Harness() {
    const [value, setValue] = useState(START);

    return (
        <ChoiceOptionsEditor
            campaignId="c1"
            owner="class"
            value={value}
            onChange={(next) => {
                stored.options = next;
                setValue(next);
            }}
            errors={{ report: () => {}, drop: () => {}, prefix: 'c0' }}
        />
    );
}

describe('ChoiceOptionsEditor requirements', () => {
    afterEach(cleanup);

    it('follow a renamed option', () => {
        render(<Harness />);

        fireEvent.change(screen.getByDisplayValue('Flame'), {
            target: { value: 'Ember' },
        });

        expect(stored.options[1].requires).toEqual([stored.options[0].id]);
        expect(stored.options[0].id).not.toBe('flame');
    });

    it('leave with a removed option', () => {
        render(<Harness />);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'choices.options.remove {"name":"Flame"}',
            })
        );

        expect(stored.options).toEqual([
            { id: 'blaze', name: 'Blaze', abilities: [] },
        ]);
        expect(stored.options[0].requires).toBeUndefined();
    });
});

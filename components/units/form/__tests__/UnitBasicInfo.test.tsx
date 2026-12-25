// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UnitBasicInfo } from '../UnitBasicInfo';

import { ruleSystemOf } from '@/lib/utils/rules/systems';

afterEach(cleanup);

const fieldsOf = (key?: string) => {
    render(
        <UnitBasicInfo
            formData={{ level: 1 }}
            options={{
                races: [],
                systemDef: key ? ruleSystemOf({ system: { key } }) : undefined,
            }}
            onChange={() => {}}
        />
    );

    return screen
        .getAllByText(/^units\.basic\.fields\./)
        .map((label) =>
            label.textContent?.replace(/^units\.basic\.fields\.| \*$/g, '')
        );
};

const ALL = [
    'level',
    'armorClass',
    'maxHp',
    'speed',
    'initiative',
    'proficiencyBonus',
    'minTargets',
    'maxTargets',
];

describe('UnitBasicInfo', () => {
    it.each(['dnd5e', 'homm', undefined])('%s: every number of the row', (key) => {
        expect(fieldsOf(key)).toEqual(ALL);
    });

    it.each([
        ['initiative', 0],
        ['proficiencyBonus', 2],
        ['minTargets', 1],
        ['maxTargets', 1],
    ])('an emptied %s is saved as %s, not left out', (key, stored) => {
        const onChange = vi.fn();

        render(
            <UnitBasicInfo
                formData={{ [key]: 7 }}
                options={{ races: [] }}
                onChange={onChange}
            />
        );
        fireEvent.change(document.getElementById(key) as HTMLElement, {
            target: { value: '' },
        });

        expect(onChange).toHaveBeenLastCalledWith({ [key]: stored });
    });

    it('wfrp: no field for a number its rules never read', () => {
        expect(fieldsOf('wfrp')).toEqual([
            'level',
            'minTargets',
            'maxTargets',
        ]);
        expect(
            screen.getByLabelText(/^gameTerms\.stats\.wounds/)
        ).toBeTruthy();
    });
});

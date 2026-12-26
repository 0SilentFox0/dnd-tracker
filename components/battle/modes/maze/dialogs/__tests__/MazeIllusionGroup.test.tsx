// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MazeIllusionGroup } from '../MazeIllusionGroup';

import type { IllusionGroupsForm } from '@/lib/hooks/battle/modes/maze';

vi.mock('@/lib/hooks/units', () => ({
    useUnitPicker: () => {
        const [raceKey, selectRace] = useState('');

        return { raceKey, selectRace, raceOptions: [], tiers: [] };
    },
}));

vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({
        value,
        onValueChange,
        ...props
    }: {
        value: string;
        onValueChange: (v: string) => void;
        'aria-label': string;
    }) => (
        <input
            aria-label={props['aria-label']}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
        />
    ),
}));

const HEROES = ['h1', 'h2', 'h3'].map((id) => ({ id, name: id }));

function Harness() {
    const [members, setMembers] = useState(
        HEROES.map(({ id }) => ({ id, disguise: null }))
    );

    const form = {
        rows: [{ heroes: members }],
        heroOptions: () => [],
        removeMember: (_group: number, index: number) =>
            setMembers((all) => all.filter((_, i) => i !== index)),
    } as unknown as IllusionGroupsForm;

    return (
        <MazeIllusionGroup
            campaignId="c1"
            heroes={HEROES}
            form={form}
            groupIndex={0}
        />
    );
}

afterEach(cleanup);

describe('MazeIllusionGroup', () => {
    it('does not hand the race browsed for a removed hero to the next one', () => {
        render(<Harness />);

        const races = () =>
            screen.getAllByRole('textbox', {
                name: 'battleDm.addParticipant.race',
            }) as HTMLInputElement[];

        fireEvent.change(races()[0], { target: { value: 'orcs' } });
        fireEvent.click(
            screen.getAllByRole('button', { name: 'common.actions.remove' })[1]
        );

        expect(races().map((r) => r.value)).toEqual(['', '']);
    });
});

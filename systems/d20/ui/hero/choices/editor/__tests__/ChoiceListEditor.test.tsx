// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    listOptions,
    pickOption,
} from '@/components/ui/__tests__/radix-select';
import type { Choice, ChoiceOwner } from '@/systems/d20/types/choices';
import { ChoiceListEditor } from '@/systems/d20/ui/hero/choices/editor/ChoiceListEditor';

vi.mock('@/components/abilities', () => ({
    AbilityListEditor: ({ value }: { value: unknown[] }) => (
        <div data-testid="ability-editor">{value.length}</div>
    ),
}));
vi.mock('@/lib/hooks/spells', () => ({
    useSpellRefs: () => ({ data: [{ id: 'sp1', name: 'Druidcraft', level: 0 }] }),
}));

function Harness({
    owner,
    initial = [],
}: {
    owner: ChoiceOwner;
    initial?: Choice[];
}) {
    const [value, setValue] = useState<Choice[]>(initial);

    return (
        <>
            <ChoiceListEditor
                campaignId="c1"
                owner={owner}
                value={value}
                onChange={setValue}
                classColumns={[
                    {
                        key: 'metamagic',
                        label: 'Metamagic',
                        values: Array(20).fill('2'),
                    },
                ]}
            />
            <output data-testid="json">{JSON.stringify(value)}</output>
        </>
    );
}

const json = () =>
    JSON.parse(screen.getByTestId('json').textContent ?? '[]') as Choice[];

describe('ChoiceListEditor', () => {
    afterEach(cleanup);

    it('edits the grant policy of a spell choice', async () => {
        render(
            <Harness
                owner="class"
                initial={[
                    {
                        id: 'signature',
                        label: 'Signature',
                        level: 20,
                        count: 2,
                        kind: 'spell',
                        spells: { lists: ['Wizard'], minLevel: 3, maxLevel: 3 },
                    },
                ]}
            />
        );
        fireEvent.click(
            screen.getByRole('checkbox', { name: 'choices.grant.freeCast' })
        );
        expect(json()[0].grant).toMatchObject({
            uses: 1,
            rest: 'long',
            via: 'grant',
        });
        await pickOption(
            screen.getByLabelText('choices.grant.restAria'),
            'choices.grant.restShort'
        );
        fireEvent.change(screen.getByLabelText('choices.grant.circleAria'), {
            target: { value: '3' },
        });
        expect(json()[0].grant).toMatchObject({ rest: 'short', castLevel: 3 });
    });

    it('adds a choice and switches its kind', async () => {
        render(<Harness owner="class" />);

        fireEvent.click(
            screen.getByRole('button', { name: 'choices.list.add' })
        );
        await pickOption(
            screen.getByLabelText('choices.header.kind'),
            'choices.kinds.abilityScore'
        );

        expect(json()[0]).toMatchObject({
            kind: 'abilityScore',
            points: 2,
            max: 20,
        });
    });

    it('class: count from a table column; race: lineage; feat: no nested feat kind', async () => {
        render(
            <Harness
                owner="class"
                initial={[
                    {
                        id: 'm',
                        label: 'Metamagic',
                        level: 2,
                        count: 1,
                        kind: 'option',
                        options: [],
                    },
                ]}
            />
        );

        await pickOption(
            screen.getByLabelText('choices.list.scale'),
            'Metamagic'
        );

        expect(json()[0].count).toEqual({ scale: 'metamagic' });

        cleanup();
        render(
            <Harness
                owner="race"
                initial={[
                    {
                        id: 'l',
                        label: 'Lineage',
                        level: 1,
                        count: 1,
                        kind: 'option',
                        options: [],
                    },
                ]}
            />
        );

        fireEvent.click(screen.getByLabelText('choices.list.lineage'));

        expect(json()[0].lineage).toBe(true);

        cleanup();
        render(
            <Harness
                owner="feat"
                initial={[
                    { id: 's', label: 'S', level: 1, count: 1, kind: 'skill' },
                ]}
            />
        );

        expect(
            (
                await listOptions(screen.getByLabelText('choices.header.kind'))
            ).map((o) => o.textContent)
        ).not.toContain('choices.kinds.feat');
        expect(screen.queryByLabelText('choices.header.level')).toBeNull();
    });

    it('options: add, name gives the id, race options take spells', () => {
        render(
            <Harness
                owner="race"
                initial={[
                    {
                        id: 'l',
                        label: 'Lineage',
                        level: 1,
                        count: 1,
                        kind: 'option',
                        options: [],
                    },
                ]}
            />
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'choices.options.add' })
        );
        fireEvent.change(screen.getByLabelText('choices.options.name'), {
            target: { value: 'Wood Elf' },
        });
        fireEvent.click(
            screen.getByRole('button', { name: 'choices.optionSpells.add' })
        );

        expect(json()[0].options?.[0]).toMatchObject({
            id: 'wood-elf',
            name: 'Wood Elf',
            spells: [{ level: 1, spellId: 'sp1' }],
        });
        expect(screen.getAllByTestId('ability-editor')).toHaveLength(1);
    });

    it('switching the kind keeps the common fields only', async () => {
        render(
            <Harness
                owner="race"
                initial={[
                    {
                        id: 'l',
                        label: 'Lineage',
                        level: 3,
                        count: 2,
                        kind: 'option',
                        options: [{ id: 'o', name: 'O', abilities: [] }],
                        description: 'Text',
                        lineage: true,
                        atCreation: true,
                    },
                ]}
            />
        );

        await pickOption(
            screen.getByLabelText('choices.header.kind'),
            'choices.kinds.skill'
        );

        expect(json()).toEqual([
            {
                id: 'l',
                label: 'Lineage',
                level: 3,
                count: 2,
                kind: 'skill',
                description: 'Text',
                lineage: true,
            },
        ]);

        fireEvent.change(screen.getByLabelText('choices.list.count'), {
            target: { value: '' },
        });
        fireEvent.change(screen.getByLabelText('choices.list.description'), {
            target: { value: '' },
        });
        fireEvent.change(screen.getByLabelText('choices.header.id'), {
            target: { value: 'own' },
        });

        expect(json()[0]).toMatchObject({ id: 'own', count: 1 });
        expect(json()[0]).not.toHaveProperty('description');
    });

    it('options: an id of its own survives a rename, levels, links and removal', () => {
        render(
            <Harness
                owner="class"
                initial={[
                    {
                        id: 'm',
                        label: 'M',
                        level: 1,
                        count: 1,
                        kind: 'option',
                        options: [
                            { id: 'own', name: 'First', abilities: [] },
                            { id: 'second', name: 'Second', abilities: [] },
                        ],
                    },
                ]}
            />
        );

        const options = () => json()[0].options ?? [];

        const [name, other] = screen.getAllByLabelText('choices.options.name');

        fireEvent.change(name, { target: { value: 'Renamed' } });
        fireEvent.change(other, { target: { value: 'Other' } });
        expect(options().map(({ id, name }) => [id, name])).toEqual([
            ['own', 'Renamed'],
            ['other', 'Other'],
        ]);

        const [minLevel] = screen.getAllByLabelText(
            'choices.options.minLevelAria'
        );

        const link = screen.getByLabelText(
            'choices.options.requires {"name":"Other"}'
        );

        fireEvent.change(minLevel, { target: { value: '5' } });
        fireEvent.click(link);
        expect(options()[0]).toMatchObject({ minLevel: 5, requires: ['other'] });

        fireEvent.change(minLevel, { target: { value: '' } });
        fireEvent.click(link);
        fireEvent.change(
            screen.getAllByLabelText('choices.options.description')[0],
            { target: { value: '| A |\n|---|\n| 1 |' } }
        );
        expect(options()[0]).toEqual({
            id: 'own',
            name: 'Renamed',
            abilities: [],
            description: '| A |\n|---|\n| 1 |',
        });
        expect(screen.getAllByRole('columnheader')).toHaveLength(1);
        expect(
            screen.queryByRole('button', { name: 'choices.optionSpells.add' })
        ).toBeNull();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'choices.options.remove {"name":"Renamed"}',
            })
        );
        fireEvent.change(screen.getByLabelText('choices.options.id'), {
            target: { value: 'last' },
        });
        expect(options()).toEqual([{ id: 'last', name: 'Other', abilities: [] }]);
    });

    it('removes a choice', () => {
        render(
            <Harness
                owner="class"
                initial={[
                    { id: 'a', label: 'A', level: 1, count: 1, kind: 'skill' },
                ]}
            />
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'choices.header.remove {"label":"A"}',
            })
        );

        expect(json()).toEqual([]);
    });

    it('shows a visible description label, a table preview and keeps the id under the technical block', () => {
        render(
            <Harness
                owner="race"
                initial={[
                    {
                        id: 'ancestry',
                        label: 'Ancestry',
                        level: 1,
                        count: 1,
                        kind: 'option',
                        options: [],
                        description: 'Pick.\n\n| A | B |\n|---|---|\n| 1 | 2 |',
                    },
                ]}
            />
        );

        expect(screen.getByLabelText('choices.list.description')).toBeTruthy();
        expect(screen.getByText('choices.list.preview')).toBeTruthy();
        expect(screen.getAllByRole('columnheader')).toHaveLength(2);
        expect(
            screen
                .getByText('choices.header.technical')
                .closest('[data-slot="disclosure"]')
                ?.contains(screen.getByLabelText('choices.header.id'))
        ).toBe(true);
    });

    it('collapses a choice into a summary when there are several', () => {
        render(
            <Harness
                owner="race"
                initial={[
                    {
                        id: 'a',
                        label: 'First',
                        level: 1,
                        count: 1,
                        kind: 'skill',
                    },
                    {
                        id: 'b',
                        label: 'Second',
                        level: 1,
                        count: 2,
                        kind: 'skill',
                    },
                ]}
            />
        );

        expect(screen.getByText('First').closest('button')?.dataset.state).toBe(
            'closed'
        );
    });
});

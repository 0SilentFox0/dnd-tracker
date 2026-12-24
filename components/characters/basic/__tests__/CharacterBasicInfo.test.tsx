// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CharacterBasicInfo } from '@/components/characters/basic/CharacterBasicInfo';
import { CampaignRole } from '@/lib/constants/campaigns';
import { CharacterType } from '@/lib/constants/characters';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';

vi.mock('@/lib/hooks/characters', () => ({
    useArchetypeOptions: () => ({ options: [], universalLabel: 'any' }),
    useAlignmentLabel: () => (v: string | null) => v ?? '',
}));

vi.mock('@/systems/d20/hooks/hero', () => ({
    useClassEntriesField: () => vi.fn(),
}));

afterEach(cleanup);

const bindings = {
    data: {
        name: 'Zehir',
        type: CharacterType.PLAYER,
        controlledBy: 'u1',
        level: 3,
        class: 'Mage',
        subclass: '',
        archetype: '',
        race: 'Elf',
        subrace: '',
        alignment: '',
        avatar: '',
        classes: [],
    },
    set: vi.fn(),
} as unknown as CharacterFormBindings['basicInfo'];

const ids = () =>
    [
        ...screen.queryAllByRole('textbox'),
        ...screen.queryAllByRole('combobox'),
        ...screen.queryAllByRole('spinbutton'),
    ]
        .map((el) => el.id)
        .sort();

describe('CharacterBasicInfo', () => {
    it('renders every field in the full layout', () => {
        render(<CharacterBasicInfo basicInfo={bindings} />);

        expect(ids()).toEqual(
            [
                'archetype',
                'class',
                'controlledBy',
                'level',
                'name',
                'race',
                'subclass',
                'subrace',
            ].sort()
        );
    });

    it('offers the players first and the marked DM last as the owner', () => {
        const { container } = render(
            <CharacterBasicInfo
                basicInfo={bindings}
                campaignMembers={[
                    { id: 'gm', displayName: 'Olha', role: CampaignRole.DM },
                    {
                        id: 'u1',
                        displayName: 'Anna',
                        role: CampaignRole.PLAYER,
                    },
                ]}
            />
        );

        fireEvent.keyDown(container.querySelector('#controlledBy')!, {
            key: 'ArrowDown',
        });

        expect(
            screen.getAllByRole('option').map((o) => o.textContent)
        ).toEqual(['Anna', 'Olha · DM']);
    });

    it('omits the class field with hide.class', () => {
        render(
            <CharacterBasicInfo basicInfo={bindings} hide={{ class: true }} />
        );

        expect(ids()).not.toContain('class');
        expect(ids()).not.toContain('subclass');
    });

    it('has no portrait section or upload', () => {
        render(<CharacterBasicInfo basicInfo={bindings} />);

        expect(screen.queryByText(/sections\.portrait/)).toBeNull();
        expect(screen.queryByText('characters.form.basic.avatar')).toBeNull();
    });

    it('renders type as a radiogroup with two radios', () => {
        render(<CharacterBasicInfo basicInfo={bindings} />);

        const group = screen.getByRole('radiogroup', {
            name: 'characters.form.basic.type',
        });

        expect(within(group).getAllByRole('radio')).toHaveLength(2);
    });

    it('renders alignment as a radiogroup with 10 options', () => {
        render(<CharacterBasicInfo basicInfo={bindings} />);

        const group = screen
            .getAllByRole('radiogroup')
            .find((g) => g.id === 'alignment') as HTMLElement;

        expect(
            within(group.parentElement as HTMLElement).getAllByRole('radio')
        ).toHaveLength(10);
    });

    it('class mode shows the class field of the system instead of the plain ones', () => {
        render(
            <CharacterBasicInfo
                basicInfo={bindings}
                classMode={{
                    classes: [],
                    byId: {},
                    Field: ({ value }) => <p>rows:{value.length}</p>,
                }}
            />
        );

        expect(screen.getByText('rows:0')).toBeTruthy();
        expect(ids()).not.toContain('class');
        expect(ids()).not.toContain('level');
    });

    it('renders the class slots', () => {
        render(
            <CharacterBasicInfo
                basicInfo={bindings}
                classSlots={{ action: <i>act</i>, aside: <i>side</i> }}
            />
        );

        expect(screen.getByText('act')).toBeTruthy();
        expect(screen.getByText('side')).toBeTruthy();
    });
});

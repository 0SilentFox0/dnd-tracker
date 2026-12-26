// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/components/systems/registry';
import { CharacterBasicInfo } from '@/components/characters/basic/CharacterBasicInfo';
import { systemUiOf } from '@/components/systems';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { CharacterType } from '@/lib/constants/characters';
import { HERO_KINDS } from '@/lib/constants/characters/hero-kinds';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';

vi.mock('@/lib/hooks/characters', () => ({
    useArchetypeOptions: () => ({ options: [], universalLabel: 'any' }),
    useAlignmentLabel: () => (v: string | null) => v ?? '',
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
    ]
        .map((el) => el.id)
        .sort();

describe('CharacterBasicInfo', () => {
    it('renders every field in the full layout', async () => {
        render(
            <CharacterBasicInfo
                basicInfo={bindings}
                archetypes={HERO_KINDS}
                slots={{ hero: systemUiOf('dnd5e').hero }}
            />
        );

        await waitFor(() =>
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
            )
        );
    });

    it('draws no field of a system without one', () => {
        render(<CharacterBasicInfo basicInfo={bindings} />);

        expect(ids()).not.toContain('subclass');
        expect(ids()).not.toContain('subrace');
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

    it('writes the level as a number, an empty one as the first', () => {
        const set = vi.fn();

        render(
            <CharacterBasicInfo basicInfo={{ ...bindings, set } as never} />
        );

        const level = document.getElementById('level') as HTMLElement;

        fireEvent.change(level, { target: { value: '7' } });
        fireEvent.change(level, { target: { value: '' } });

        expect(set.mock.calls).toEqual([
            ['level', 7],
            ['level', 1],
        ]);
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

    it('the class field of the system replaces the plain ones', () => {
        render(
            <CharacterBasicInfo
                basicInfo={bindings}
                slots={{ field: <p>rows</p> }}
            />
        );

        expect(screen.getByText('rows')).toBeTruthy();
        expect(ids()).not.toContain('class');
        expect(ids()).not.toContain('level');
    });

    it('renders the class slots', () => {
        render(
            <CharacterBasicInfo
                basicInfo={bindings}
                slots={{ action: <i>act</i>, aside: <i>side</i> }}
            />
        );

        expect(screen.getByText('act')).toBeTruthy();
        expect(screen.getByText('side')).toBeTruthy();
    });
});

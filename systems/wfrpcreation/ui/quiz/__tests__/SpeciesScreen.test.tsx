// @vitest-environment happy-dom
import {
    act,
    cleanup,
    fireEvent,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpeciesScreen } from '../SpeciesScreen';
import { makeForm } from './make-form';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithConfirm } from '@/lib/i18n/test/render-uk';
import { SpeciesProfileSchema } from '@/systems/wfrp/rules/species/schema';
import type { SpeciesProfile } from '@/systems/wfrpcreation/rules';
import type { Race } from '@/types/content/races';

enableRealIntl();

vi.mock('@/components/ui/select-field', () => ({
    SelectField: (p: {
        'aria-label'?: string;
        value: string;
        onValueChange: (v: string) => void;
        options: { value: string; label: string }[];
    }) => (
        <select
            aria-label={p['aria-label']}
            value={p.value}
            onChange={(e) => p.onValueChange(e.target.value)}
        >
            <option value="" />
            {p.options.map((o) => (
                <option key={o.value} value={o.value}>
                    {o.label}
                </option>
            ))}
        </select>
    ),
}));

afterEach(cleanup);

type Over = NonNullable<Parameters<typeof makeForm>[0]>;

const species = (id: string, name: string, profile: object = {}) => ({
    race: { id, name } as Race,
    profile: SpeciesProfileSchema.parse(profile) as SpeciesProfile,
});

const human = species('human', 'Рівнинець', {
    mods: { ws: 5, bs: -5 },
    move: 4,
    fate: 2,
    fortune: 3,
    extraWounds: 1,
    talents: ['doomed'],
});

const dwarf = species('dwarf', 'Горянин');

const mount = (over: Over = {}) => {
    const form = makeForm({
        ...over,
        species: {
            data: [human, dwarf],
            selected: 'human',
            ...over.species,
        },
        profile: human.profile,
    });

    renderWithConfirm(<SpeciesScreen form={form} />);

    return form;
};

const tile = (name: string) => screen.getByRole('radio', { name });

const panel = () => screen.getByRole('complementary');

describe('SpeciesScreen', () => {
    it('takes the name', () => {
        const form = mount();

        fireEvent.change(screen.getByRole('textbox', { name: "Ім'я" }), {
            target: { value: 'Ансель' },
        });

        expect(form.identity.set).toHaveBeenCalledWith({ name: 'Ансель' });
        expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
    });

    it('marks an empty name after a blocked create', () => {
        mount({
            revealed: true,
            quiz: { missing: [{ stepId: 'species', questionId: 'name' }] },
        } as Over);

        expect(screen.getByRole('textbox')).toHaveAttribute(
            'aria-invalid',
            'true'
        );
    });

    it('the panel shows what the chosen species gives', () => {
        mount({
            canon: {
                ...makeForm().canon,
                speciesSkills: {
                    count: 0,
                    options: [],
                    languages: ['language:classical'],
                    picked: [],
                    toggle: vi.fn(),
                },
            },
        });

        expect(
            within(panel()).getByRole('heading', { name: 'Рівнинець' })
        ).toBeInTheDocument();
        expect(panel()).toHaveTextContent('Рух4');
        expect(panel()).toHaveTextContent('Доля2');
        expect(panel()).toHaveTextContent('Удача3');
        expect(panel()).toHaveTextContent('Додаткові рани1');

        for (const text of [
            '+5 Володіння зброєю, −5 Стрільба',
            'T-doomed',
            'Мова (Класична)',
        ])
            expect(within(panel()).getByText(text)).toBeInTheDocument();
    });

    it('says so when the species has no bonuses', () => {
        renderWithConfirm(
            <SpeciesScreen
                form={makeForm({
                    species: { data: [human, dwarf], selected: 'dwarf' },
                    profile: dwarf.profile,
                })}
            />
        );

        expect(within(panel()).getByText('без бонусів')).toBeInTheDocument();
    });

    it('the rolled species switch is for the new edition only', () => {
        const form = mount();

        fireEvent.click(within(panel()).getByRole('switch'));

        expect(form.canon?.setSpeciesRolled).toHaveBeenCalledWith(true);

        cleanup();
        mount({ canon: undefined });

        expect(screen.queryByRole('switch')).toBeNull();
    });

    it('another species is taken at once while nothing is rolled', () => {
        const form = mount();

        fireEvent.click(tile('Горянин'));

        expect(form.species.select).toHaveBeenCalledWith('dwarf');
        expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('asks before another species drops the rolls', async () => {
        const form = mount({ species: { hasRolls: true } });

        fireEvent.click(tile('Горянин'));

        const dialog = await screen.findByRole('alertdialog');

        expect(dialog).toHaveTextContent('скинуться');
        expect(form.species.select).not.toHaveBeenCalled();

        await act(async () =>
            fireEvent.click(
                within(dialog).getByRole('button', { name: 'Змінити вид' })
            )
        );

        expect(form.species.select).toHaveBeenCalledExactlyOnceWith('dwarf');
    });

    it('keeps the species when the user changes their mind', async () => {
        const form = mount({ species: { hasRolls: true } });

        fireEvent.click(tile('Горянин'));

        const dialog = await screen.findByRole('alertdialog');

        await act(async () =>
            fireEvent.click(
                within(dialog).getByRole('button', { name: 'Скасувати' })
            )
        );

        expect(form.species.select).not.toHaveBeenCalled();
    });

    it('a click on the chosen species neither asks nor selects', async () => {
        const form = mount({ species: { hasRolls: true } });

        await act(async () => fireEvent.click(tile('Рівнинець')));

        expect(screen.queryByRole('alertdialog')).toBeNull();
        expect(form.species.select).not.toHaveBeenCalled();
    });

    it('the GM chooses the player of a player hero', () => {
        const setOwnerId = vi.fn();

        const dm = {
            needsPlayer: true,
            members: [
                { id: 'gm', displayName: 'Ольга', role: 'dm' },
                {
                    id: 'p1',
                    displayName: 'Анна',
                    email: 'a@x.io',
                    role: 'player',
                },
            ],
            ownerId: '',
            setOwnerId,
        } as unknown as NonNullable<Over['dm']>;

        mount({ dm });
        fireEvent.change(screen.getByRole('combobox', { name: 'Гравець' }), {
            target: { value: 'p1' },
        });

        expect(setOwnerId).toHaveBeenCalledWith('p1');
        expect(
            screen.getAllByRole('option').map((o) => o.textContent)
        ).toEqual(['', 'Анна (a@x.io)', 'Ольга · DM']);

        cleanup();
        mount({ dm: { ...dm, needsPlayer: false } });

        expect(screen.queryByRole('combobox')).toBeNull();
    });
});

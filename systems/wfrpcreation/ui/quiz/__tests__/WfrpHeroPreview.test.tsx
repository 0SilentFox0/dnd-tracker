// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { WfrpHeroPreview } from '../WfrpHeroPreview';
import { makeCareer, makeForm } from './make-form';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithConfirm } from '@/lib/i18n/test/render-uk';
import { SpeciesProfileSchema } from '@/systems/wfrp/rules/species/schema';
import type { SpeciesProfile } from '@/systems/wfrpcreation/rules';
import type { Race } from '@/types/content/races';

enableRealIntl();
afterEach(cleanup);

type Over = NonNullable<Parameters<typeof makeForm>[0]>;

const emptyCanon = makeForm().canon as NonNullable<
    ReturnType<typeof makeForm>['canon']
>;

const rolls = [13, 7, 11, 15, 9, 12, 6, 10, 8, 9];

const profile = SpeciesProfileSchema.parse({
    mods: { ws: 5, bs: -5 },
}) as SpeciesProfile;

const mount = (over: Over = {}) => {
    const form = makeForm({
        ...over,
        species: {
            data: [
                {
                    race: {
                        id: 'human',
                        name: 'Рівнинець',
                        icon: '/human.webp',
                    } as Race,
                    profile,
                },
            ],
            selected: 'human',
        },
        profile,
        career: { all: [makeCareer('ca', 'Поромник')], ...over.career },
    });

    const { container } = renderWithConfirm(<WfrpHeroPreview form={form} />);

    return { form, photo: () => container.querySelector('img')?.src ?? '' };
};

const scores = () =>
    screen.getAllByTestId('quiz-score').map((el) => el.textContent);

const talents = () =>
    screen.queryAllByRole('listitem').map((li) => li.textContent);

describe('WfrpHeroPreview', () => {
    it('shows the name, the species, the career and ten totals', () => {
        mount({
            identity: { values: { name: 'Ансель' } },
            career: { careerId: 'ca' },
            stats: { rolls },
            canon: {
                distribution: {
                    ...emptyCanon.distribution,
                    values: { s: 2 },
                },
            },
        });

        expect(
            screen.getByRole('heading', { name: 'Ансель' })
        ).toBeInTheDocument();
        expect(screen.getByText('Рівнинець')).toBeInTheDocument();
        expect(screen.getByText('Поромник')).toBeInTheDocument();
        expect(scores()).toEqual([
            'ВЗ38',
            'СТ22',
            'С33',
            'Ст35',
            'Ін29',
            'Сп32',
            'Мт26',
            'Інт30',
            'Вл28',
            'Чр29',
        ]);
    });

    it('before the roll shows the base with the species bonus', () => {
        mount();

        expect(
            screen.getByRole('heading', { name: 'Безіменний герой' })
        ).toBeInTheDocument();
        expect(scores().slice(0, 3)).toEqual(['ВЗ25', 'СТ15', 'С20']);
        expect(screen.getByText('—')).toBeInTheDocument();
    });

    it('counts the values the player has rearranged', () => {
        mount({
            stats: {
                mode: 'rearranged',
                rolls,
                arranged: [...rolls].reverse(),
            },
        });

        expect(scores()[0]).toBe('ВЗ34');
    });

    it('lists every talent, taking the sources in turn, and counts them', () => {
        mount({
            talents: {
                fixed: ['fix1', 'fix2', 'fix3'],
                count: 1,
                rolled: ['roll1'],
            },
            canon: {
                speciesTalents: {
                    ...emptyCanon.speciesTalents,
                    groups: [['pair1', 'pair2']],
                    picked: ['pair2'],
                },
                careerTalent: {
                    ...emptyCanon.careerTalent,
                    options: ['job'],
                    picked: 'job',
                },
            },
        });

        expect(talents()).toEqual([
            'T-fix1Талант виду',
            "T-jobТалант кар'єри",
            'T-roll1Випадковий талант',
            'T-fix2Талант виду',
            'T-fix3Талант виду',
            'T-pair2Талант виду',
        ]);
        expect(
            screen.getByRole('heading', { name: 'Таланти · 6' })
        ).toBeInTheDocument();
    });

    it('counts a picked species talent among those of the species', () => {
        mount({
            canon: {
                speciesTalents: {
                    ...emptyCanon.speciesTalents,
                    groups: [
                        ['a', 'b'],
                        ['c', 'd'],
                    ],
                    // the first choice is still open
                    picked: Object.assign([], { 1: 'd' }),
                },
            },
        });

        expect(talents()).toEqual(['T-dТалант виду']);
    });

    it('spinning dice give neither the career nor the talents away', () => {
        mount({
            career: { careerId: 'ca' },
            talents: { count: 1, rolled: ['roll1'] },
            stats: { rolls },
            shown: (key, final) =>
                key.startsWith('stat')
                    ? 2
                    : key === 'career0' || key === 'talent0'
                      ? `крутиться ${key}`
                      : final,
        });

        expect(screen.getByText('крутиться career0')).toBeInTheDocument();
        expect(screen.queryByText('Поромник')).toBeNull();
        expect(talents()).toEqual(['крутиться talent0Випадковий талант']);
        expect(scores()[0]).toBe('ВЗ27');
    });

    it('the species art stands in until the hero has a photo of their own', async () => {
        const { form, photo } = mount();

        expect(photo()).toContain('human.webp');

        fireEvent.click(
            screen.getByRole('button', { name: 'Змінити фото героя' })
        );
        fireEvent.change(
            within(await screen.findByRole('dialog')).getByLabelText(
                'Посилання на зображення'
            ),
            { target: { value: 'https://a.b/c.png' } }
        );

        expect(form.identity.set).toHaveBeenCalledWith({
            avatar: 'https://a.b/c.png',
        });

        cleanup();

        const own = mount({
            identity: { values: { name: '', avatar: 'https://a.b/c.png' } },
        });

        expect(own.photo()).toContain('c.png');
    });

    it('an edited draft shows the name and the photo only', () => {
        renderWithConfirm(
            <WfrpHeroPreview
                form={makeForm({ identity: { values: { name: 'Ансель' } } })}
            />
        );

        expect(
            screen.getByRole('heading', { name: 'Ансель' })
        ).toBeInTheDocument();
        expect(screen.getAllByRole('heading')).toHaveLength(1);
        expect(screen.queryAllByTestId('quiz-score')).toHaveLength(0);
        expect(screen.queryByText('—')).toBeNull();
    });
});

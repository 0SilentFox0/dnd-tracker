// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StatsScreen } from '../StatsScreen';
import { makeForm } from './make-form';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();
afterEach(cleanup);

type Over = NonNullable<Parameters<typeof makeForm>[0]>;

const rolls = [13, 7, 11, 15, 9, 12, 6, 10, 8, 9];

const distribution = (
    cap: 0 | 3 | 6,
    values: Record<string, number> = {}
): Over['canon'] => ({
    distribution: { keys: ['s', 't', 'ag'], values, step: vi.fn(), cap },
});

const rearranged = (over: Over = {}) =>
    makeForm({
        ...over,
        stats: { mode: 'rearranged', rolls, arranged: rolls, ...over.stats },
    });

const cards = () => screen.getAllByRole('listitem');

const card = (name: string) =>
    screen.getByRole('button', { name: new RegExp(`^${name}`) });

describe('StatsScreen', () => {
    it('without a roll offers it and shows no totals', () => {
        const form = makeForm();

        render(<StatsScreen form={form} />);

        expect(screen.getAllByText('20 + 2к10')).toHaveLength(10);

        fireEvent.click(
            screen.getByRole('button', { name: 'Кинути характеристики' })
        );

        expect(form.stats.roll).toHaveBeenCalledTimes(1);
    });

    it('adds up the base, the species bonus, the roll and the career bonus', () => {
        const form = makeForm({
            stats: { rolls },
            profile: { mods: { ws: 5, bs: -10 } },
            canon: distribution(6, { s: 2 }),
        });

        render(<StatsScreen form={form} />);

        const [ws, bs, s, t] = cards();

        expect(within(ws).getByText('38')).toBeInTheDocument();
        expect(within(ws).getByText('20 + 5 + 13')).toBeInTheDocument();
        expect(within(bs).getByText('17')).toBeInTheDocument();
        expect(within(bs).getByText('20 − 10 + 7')).toBeInTheDocument();
        expect(within(s).getByText('33')).toBeInTheDocument();
        expect(within(s).getByText('20 + 11 + 2')).toBeInTheDocument();
        expect(within(t).getByText('35')).toBeInTheDocument();
        expect(within(t).getByText('20 + 15')).toBeInTheDocument();
    });

    it('a kept roll is not clickable and the roll button is gone', () => {
        render(<StatsScreen form={makeForm({ stats: { rolls } })} />);

        expect(cards()).toHaveLength(10);
        expect(screen.queryAllByRole('button')).toHaveLength(0);
    });

    it('shows the rearranged values, not the raw rolls', () => {
        render(
            <StatsScreen
                form={rearranged({ stats: { arranged: [...rolls].reverse() } })}
            />
        );

        expect(within(cards()[0]).getByText('20 + 9')).toBeInTheDocument();
    });

    it('two clicks swap the first and the fourth card', () => {
        const form = rearranged();

        render(<StatsScreen form={form} />);
        fireEvent.click(card('Володіння зброєю'));

        expect(card('Володіння зброєю')).toHaveAttribute(
            'aria-pressed',
            'true'
        );
        expect(
            screen.getByText('тепер клацни другу картку')
        ).toBeInTheDocument();

        fireEvent.click(card('Статура'));

        expect(form.stats.swap).toHaveBeenCalledExactlyOnceWith(0, 3);
        expect(card('Володіння зброєю')).toHaveAttribute(
            'aria-pressed',
            'false'
        );
    });

    it('a second click on the same card takes the choice back', () => {
        const form = rearranged();

        render(<StatsScreen form={form} />);
        fireEvent.click(card('Сила'));
        fireEvent.click(card('Сила'));

        expect(card('Сила')).toHaveAttribute('aria-pressed', 'false');

        fireEvent.click(card('Воля'));

        expect(form.stats.swap).not.toHaveBeenCalled();
    });

    it('another way of rolling drops the chosen card', () => {
        const form = rearranged();

        render(<StatsScreen form={form} />);
        fireEvent.click(card('Сила'));
        fireEvent.click(
            screen.getByRole('radio', { name: 'Вільний розподіл' })
        );

        expect(form.stats.setMode).toHaveBeenCalledWith('free');
        expect(card('Сила')).toHaveAttribute('aria-pressed', 'false');
    });

    it('only the three career cards take the career bonus', () => {
        const canon = distribution(6, { t: 2 });

        const form = makeForm({ stats: { rolls }, canon });

        render(<StatsScreen form={form} />);

        expect(
            screen
                .getAllByRole('button', { name: /^Більше/ })
                .map((b) => b.getAttribute('aria-label'))
        ).toEqual(['Більше: Сила', 'Більше: Статура', 'Більше: Спритність']);
        expect(screen.getByText(/Бонус кар'єри 2 \/ 6/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Більше: Сила' }));

        expect(form.canon?.distribution.step).toHaveBeenCalledWith('s', 1, 6);
        expect(
            screen.getByRole('button', { name: 'Менше: Сила' })
        ).toBeDisabled();
    });

    it('a bonus above a lower limit stays visible and can be taken back', () => {
        const form = rearranged({ canon: distribution(3, { s: 6 }) });

        render(<StatsScreen form={form} />);

        expect(screen.getByText(/Бонус кар'єри 6 \/ 3/)).toHaveAttribute(
            'data-done',
            'false'
        );

        for (const name of ['Сила', 'Статура', 'Спритність'])
            expect(
                screen.getByRole('button', { name: `Більше: ${name}` })
            ).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: 'Менше: Сила' }));

        expect(form.canon?.distribution.step).toHaveBeenCalledWith('s', -1, 3);
        expect(form.stats.swap).not.toHaveBeenCalled();
    });

    it('a blocked Create points at the bonus that is left', () => {
        render(
            <StatsScreen
                form={makeForm({
                    stats: { rolls },
                    canon: distribution(6, { s: 1 }),
                    revealed: true,
                    quiz: {
                        missing: [
                            { stepId: 'stats', questionId: 'careerBonus' },
                        ],
                    },
                })}
            />
        );

        expect(
            screen.getByRole('region', { name: 'Характеристики' })
        ).toHaveAttribute('data-invalid', 'true');
    });

    it('free points move one by one inside the limits', () => {
        const points = [10, 4, 16, 10, 10, 10, 10, 10, 10, 9];

        const form = makeForm({
            stats: { mode: 'free', points },
            canon: distribution(0),
        });

        render(<StatsScreen form={form} />);

        const counter = screen.getByText('Розподілено 99 з 100');

        expect(counter).toHaveAttribute('data-done', 'false');
        expect(counter).not.toHaveAttribute('data-over');
        expect(screen.getAllByRole('button', { name: /^Більше/ })).toHaveLength(
            10
        );
        expect(
            screen.getByRole('button', { name: 'Менше: Стрільба' })
        ).toBeDisabled();
        expect(
            screen.getByRole('button', { name: 'Більше: Сила' })
        ).toBeDisabled();

        fireEvent.click(
            screen.getByRole('button', { name: 'Більше: Володіння зброєю' })
        );

        expect(form.stats.setPoint).toHaveBeenCalledWith(0, 11);
        expect(screen.queryByText(/Бонус кар'єри/)).toBeNull();
        expect(
            screen.queryByRole('button', { name: 'Кинути характеристики' })
        ).toBeNull();
    });

    it('a spent budget closes every plus, a minus gives a point back', () => {
        const form = makeForm({ stats: { mode: 'free' } });

        render(<StatsScreen form={form} />);

        const counter = screen.getByText('Розподілено 100 з 100');

        expect(counter).toHaveAttribute('data-done', 'true');
        expect(counter).not.toHaveAttribute('data-over');

        for (const plus of screen.getAllByRole('button', { name: /^Більше/ }))
            expect(plus).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: 'Менше: Сила' }));

        expect(form.stats.setPoint).toHaveBeenCalledExactlyOnceWith(2, 9);
    });

    it('a budget the GM has lowered shows as exceeded and leaves only the minus', () => {
        render(
            <StatsScreen
                form={makeForm({ stats: { mode: 'free', budget: 90 } })}
            />
        );

        const counter = screen.getByText('Розподілено 100 з 90');

        expect(counter).toHaveAttribute('data-done', 'false');
        expect(counter).toHaveAttribute('data-over', 'true');
        expect(
            screen.getByRole('button', { name: 'Більше: Сила' })
        ).toBeDisabled();
        expect(
            screen.getByRole('button', { name: 'Менше: Сила' })
        ).toBeEnabled();
    });

    it('spinning dice show in the total', () => {
        const form = makeForm({
            stats: { rolls },
            shown: (key, final) => (key === 'stat0' ? 3 : final),
        });

        render(<StatsScreen form={form} />);

        expect(within(cards()[0]).getByText('23')).toBeInTheDocument();
    });

    it('tells about the extra Fate for three kept rolls', () => {
        render(
            <StatsScreen
                form={makeForm({
                    stats: { rolls },
                    canon: { fateBonus: true },
                })}
            />
        );

        expect(screen.getByText(/\+1 до Долі/)).toBeInTheDocument();
    });

    it('the older edition shows the experience for a kept roll', () => {
        render(
            <StatsScreen
                form={makeForm({
                    canon: undefined,
                    xp: { statBonus: { rolled: 50, rearranged: 25, free: 0 } },
                })}
            />
        );

        expect(
            screen.getByRole('radio', { name: 'Кидок (+50 досвіду)' })
        ).toBeInTheDocument();
        expect(
            screen.getByRole('radio', { name: 'Вільний розподіл' })
        ).toBeInTheDocument();
    });
});

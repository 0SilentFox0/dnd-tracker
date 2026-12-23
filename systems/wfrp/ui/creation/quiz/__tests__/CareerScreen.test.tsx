// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { CareerScreen } from '../CareerScreen';
import { makeCareer, makeForm } from './make-form';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();
afterEach(cleanup);

const all = [
    makeCareer(
        'ferry',
        'Поромник',
        {
            name: 'Канатний помічник',
            status: 'Brass 3',
            characteristics: ['s', 't', 'ag'],
            skills: ['athletics', 'trade:boatbuilder'],
            talents: ['line'],
            trappings: ['Моток линви', 'Човновий гак'],
        },
        'Річковик'
    ),
    makeCareer(
        'courier',
        "Кур'єр",
        { name: 'Посильний', status: 'Вільні люди' },
        'Мисливець'
    ),
    makeCareer('eel', 'Вугроловець', { name: 'Лагодник сіток' }, 'Річковик'),
];

const rolls = [
    { roll: 31, careerId: 'ferry' },
    { roll: 35, careerId: 'ferry' },
    { roll: 58, careerId: 'courier' },
];

const rows = () =>
    within(screen.getByRole('radiogroup', { name: "Кар'єра" })).getAllByRole(
        'radio'
    );

const panel = () => screen.getByRole('complementary');

describe('CareerScreen', () => {
    it('without a roll offers it', () => {
        const form = makeForm({ career: { all } });

        render(<CareerScreen form={form} />);
        fireEvent.click(screen.getByRole('button', { name: "Кинути кар'єру" }));

        expect(form.career.roll).toHaveBeenCalledTimes(1);
        expect(
            screen.queryByRole('radiogroup', { name: "Кар'єра" })
        ).toBeNull();
    });

    it('lists the rolled careers once each, with the roll and the details', () => {
        const form = makeForm({ career: { all, mode: 'choice', rolls } });

        render(<CareerScreen form={form} />);

        const [ferry, courier, ...rest] = rows();

        expect(rest).toHaveLength(0);
        expect(ferry).toHaveTextContent('31');
        expect(ferry).toHaveTextContent('Поромник');
        expect(ferry).toHaveTextContent('Річковик · Канатний помічник');
        expect(ferry).toHaveTextContent('Ст');
        expect(screen.getByText('обери одну з двох')).toBeInTheDocument();

        fireEvent.click(courier);

        expect(form.career.pick).toHaveBeenCalledWith('courier');
    });

    it('a kept roll leaves the first career only', () => {
        render(
            <CareerScreen
                form={makeForm({
                    career: { all, mode: 'rolled', rolls, careerId: 'ferry' },
                })}
            />
        );

        expect(rows()).toHaveLength(1);
        expect(rows()[0]).toHaveAttribute('aria-checked', 'true');
        expect(screen.getByText('перекидати не можна')).toBeInTheDocument();
    });

    it('free choice searches the whole list and picks from it', () => {
        const form = makeForm({ career: { all, mode: 'free' } });

        render(<CareerScreen form={form} />);

        expect(rows()).toHaveLength(3);
        expect(screen.getByText("3 кар'єри")).toBeInTheDocument();

        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'вугро' },
        });

        expect(rows()).toHaveLength(1);
        expect(screen.getByText("1 кар'єра")).toBeInTheDocument();

        fireEvent.click(rows()[0]);

        expect(form.career.pick).toHaveBeenCalledWith('eel');
    });

    it('a search without results can be cleared', () => {
        render(
            <CareerScreen form={makeForm({ career: { all, mode: 'free' } })} />
        );
        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'дракон' },
        });

        expect(
            screen.queryByRole('radiogroup', { name: "Кар'єра" })
        ).toBeNull();

        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: '' },
        });

        expect(rows()).toHaveLength(3);
    });

    it('the arrow keys walk the list', () => {
        const form = makeForm({
            career: { all, mode: 'free', careerId: 'ferry' },
        });

        render(<CareerScreen form={form} />);

        expect(rows().map((r) => r.tabIndex)).toEqual([0, -1, -1]);

        fireEvent.keyDown(rows()[0], { key: 'ArrowDown' });

        expect(form.career.pick).toHaveBeenCalledWith('courier');
    });

    it('the panel shows what the first level gives', () => {
        render(
            <CareerScreen
                form={makeForm({
                    career: { all, mode: 'choice', rolls, careerId: 'ferry' },
                })}
            />
        );

        expect(
            within(panel()).getByRole('heading', { name: 'Поромник' })
        ).toBeInTheDocument();

        for (const text of [
            'Мідь 3',
            'Річковик. Перший рівень: Канатний помічник',
            'Сила, Статура, Спритність',
            'Атлетика, Ремесло (Човняр)',
            'T-line',
            'Моток линви, Човновий гак',
        ])
            expect(within(panel()).getByText(text)).toBeInTheDocument();
    });

    it('a status in own words stays as it is', () => {
        render(
            <CareerScreen
                form={makeForm({
                    career: { all, mode: 'choice', rolls, careerId: 'courier' },
                })}
            />
        );

        expect(within(panel()).getByText('Вільні люди')).toBeInTheDocument();
    });

    it('the panel waits for a choice', () => {
        render(
            <CareerScreen form={makeForm({ career: { all, mode: 'free' } })} />
        );

        expect(panel()).toHaveTextContent(
            "Обери кар'єру, щоб побачити, що вона дає."
        );
    });

    it('spinning dice do not give the result away', () => {
        const base = makeForm();

        render(
            <CareerScreen
                form={makeForm({
                    career: { all, mode: 'rolled', rolls, careerId: 'ferry' },
                    reveal: { ...base.reveal, rolling: true },
                    shown: () => 'Дереворуб',
                })}
            />
        );

        expect(rows()[0]).toHaveTextContent('Дереворуб');
        expect(rows()[0]).not.toHaveTextContent('Річковик');
        expect(panel()).not.toHaveTextContent('Поромник');
    });

    it('the older edition shows the experience for a kept roll', () => {
        render(
            <CareerScreen
                form={makeForm({
                    canon: undefined,
                    career: { all },
                    xp: { careerBonus: { rolled: 50, choice: 25, free: 0 } },
                })}
            />
        );

        expect(
            screen.getByRole('radio', { name: 'Кидок (+50 досвіду)' })
        ).toBeInTheDocument();
        expect(
            screen.getByRole('radio', { name: 'Вільний вибір' })
        ).toBeInTheDocument();
    });
});

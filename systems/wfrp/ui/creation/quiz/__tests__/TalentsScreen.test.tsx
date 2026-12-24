// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { TalentsScreen } from '../TalentsScreen';
import { makeForm } from './make-form';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();
afterEach(cleanup);

type Over = NonNullable<Parameters<typeof makeForm>[0]>;

type Canon = NonNullable<ReturnType<typeof makeForm>['canon']>;

const mount = (over: Over = {}) => {
    const form = makeForm({ canon: undefined, ...over });

    render(<TalentsScreen form={form} />);

    return form;
};

const choices = (
    groups: string[][],
    picked: string[] = []
): Canon['speciesTalents'] => ({
    groups,
    picked,
    set: vi.fn(),
    names: (id) => `T-${id}`,
});

const careerTalent = (picked?: string): Canon['careerTalent'] => ({
    options: ['f0', 'f1', 'f2'],
    picked,
    set: vi.fn(),
});

const sections = () =>
    screen
        .queryAllByRole('region')
        .map((s) => within(s).getByRole('heading').textContent);

const rollButton = () =>
    screen.queryByRole('button', { name: 'Кинути таланти' });

describe('TalentsScreen', () => {
    it('shows only the parts the species has', () => {
        mount({ talents: { fixed: ['a', 'b'] } });

        expect(sections()).toEqual(['Таланти виду']);
        expect(
            screen.getAllByRole('listitem').map((li) => li.textContent)
        ).toEqual(['T-a', 'T-b']);
        expect(rollButton()).toBeNull();
    });

    it('says so when there are no talents at all', () => {
        mount();

        expect(sections()).toEqual([]);
        expect(screen.getByText('Талантів немає')).toBeInTheDocument();
    });

    it('offers the roll and hides it once the talents are rolled', () => {
        const form = mount({ talents: { count: 2 } });

        expect(sections()).toEqual(['Випадкові таланти']);
        expect(screen.getByText('0 / 2')).toBeInTheDocument();
        expect(screen.getByText(/Перекинути не можна/)).toBeInTheDocument();
        expect(screen.queryAllByRole('listitem')).toHaveLength(0);

        fireEvent.click(rollButton() as HTMLElement);

        expect(form.talents.roll).toHaveBeenCalledTimes(1);

        cleanup();
        mount({ talents: { count: 2, rolled: ['r1', 'r2'] } });

        expect(rollButton()).toBeNull();
        expect(screen.getByText('2 / 2')).toBeInTheDocument();
        expect(
            screen.getAllByRole('listitem').map((li) => li.textContent)
        ).toEqual(['T-r1', 'T-r2']);
    });

    it('the dice spin over the rolled names', () => {
        mount({
            talents: { count: 1, rolled: ['r1'] },
            shown: (key) => `крутиться ${key}`,
        });

        expect(screen.getByRole('listitem')).toHaveTextContent(
            'крутиться talent0'
        );
    });

    it('takes one talent from each species choice', () => {
        const speciesTalents = choices(
            [
                ['a', 'b'],
                ['c', 'd'],
            ],
            ['a']
        );

        mount({
            canon: { speciesTalents, careerTalent: careerTalent() },
            career: { careerId: 'ca' },
        });

        const [first, second] = [1, 2].map((n) =>
            within(screen.getByRole('radiogroup', { name: `Вибір ${n} з 2` }))
        );

        expect(first.getByRole('radio', { name: 'T-a' })).toBeChecked();
        expect(screen.getByText('1 / 2')).toBeInTheDocument();

        fireEvent.click(first.getByRole('radio', { name: 'T-b' }));
        fireEvent.click(second.getByRole('radio', { name: 'T-d' }));

        expect(vi.mocked(speciesTalents.set).mock.calls).toEqual([
            [0, 'b'],
            [1, 'd'],
        ]);
    });

    it('takes the career talent by a click or an arrow key', () => {
        const talent = careerTalent('f0');

        mount({
            canon: { careerTalent: talent },
            career: { careerId: 'ca' },
        });

        const group = screen.getByRole('radiogroup', {
            name: "Талант кар'єри",
        });

        fireEvent.click(within(group).getByRole('radio', { name: 'T-f2' }));
        fireEvent.keyDown(within(group).getByRole('radio', { name: 'T-f0' }), {
            key: 'ArrowDown',
        });

        expect(vi.mocked(talent.set).mock.calls).toEqual([['f2'], ['f1']]);
    });

    it('says which career talents the hero already has, and still lets take them', () => {
        const talent = careerTalent();

        mount({
            talents: { fixed: ['f1'], isFull: (id) => id === 'f1' },
            canon: { careerTalent: talent },
            career: { careerId: 'ca' },
        });

        expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual([
            'T-f0',
            'T-f1 вже є',
            'T-f2',
        ]);

        fireEvent.click(screen.getByRole('radio', { name: 'T-f1 вже є' }));

        expect(talent.set).toHaveBeenCalledWith('f1');
    });

    it('asks for a career only where a career gives a talent', () => {
        mount({ talents: { fixed: ['a'] }, canon: {} });

        expect(screen.getByText("Спершу кар'єра")).toBeInTheDocument();
        expect(sections()).toEqual(['Таланти виду']);

        cleanup();
        mount({ talents: { fixed: ['a'] } });

        expect(screen.queryByText("Спершу кар'єра")).toBeNull();
    });

    it('numbers the parts without gaps', () => {
        mount({
            talents: { count: 1 },
            canon: { careerTalent: careerTalent() },
            career: { careerId: 'ca' },
        });

        expect(sections()).toEqual(['Випадкові таланти', "Талант кар'єри"]);
        expect(
            screen
                .getAllByRole('region')
                .map((s) => s.querySelector('.quiz-q-index')?.textContent)
        ).toEqual(['1', '2']);
    });
});

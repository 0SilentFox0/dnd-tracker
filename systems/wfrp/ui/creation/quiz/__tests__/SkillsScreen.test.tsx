// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SkillsScreen } from '../SkillsScreen';
import { makeForm } from './make-form';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();
afterEach(cleanup);

type Canon = NonNullable<ReturnType<typeof makeForm>['canon']>;

const FIVE = ['athletics', 'cool', 'dodge', 'climb', 'charm'];

const mount = ({
    species,
    career,
    careerId = 'ca',
}: {
    species?: Partial<Canon['speciesSkills']>;
    career?: Partial<Canon['careerSkills']>;
    careerId?: string;
} = {}) => {
    const form = makeForm({
        career: { careerId },
        canon: {
            speciesSkills: {
                count: 5,
                options: [...FIVE, 'gossip'],
                languages: [],
                picked: [],
                toggle: vi.fn(),
                ...species,
            },
            careerSkills: {
                options: ['athletics', 'stealth', 'ride'],
                counts: {},
                step: vi.fn(),
                ...career,
            },
        },
    });

    render(<SkillsScreen form={form} />);

    return form.canon as Canon;
};

const ofSpecies = () =>
    within(screen.getByRole('region', { name: 'Навички виду' }));

const ofCareer = () =>
    within(screen.getByRole('region', { name: "Навички кар'єри" }));

const skill = (name: string) => ofSpecies().getByRole('checkbox', { name });

const more = (name: string) =>
    ofCareer().getByRole('button', { name: `Більше: ${name}` });

const less = (name: string) =>
    ofCareer().getByRole('button', { name: `Менше: ${name}` });

describe('SkillsScreen', () => {
    it('a click picks a species skill', () => {
        const { speciesSkills } = mount();

        fireEvent.click(skill('Атлетика'));

        expect(speciesSkills.toggle).toHaveBeenCalledExactlyOnceWith(
            'athletics',
            5
        );
    });

    it('all five taken: the rest is closed, a picked one can be given back', () => {
        const { speciesSkills } = mount({ species: { picked: FIVE } });

        expect(ofSpecies().getByText('5 / 5')).toBeInTheDocument();
        expect(skill('Пліткування')).toBeDisabled();
        expect(skill('Атлетика')).toBeChecked();

        fireEvent.click(skill('Атлетика'));

        expect(speciesSkills.toggle).toHaveBeenCalledWith('athletics', 5);
    });

    it('names the languages the species knows without a pick', () => {
        mount({ species: { languages: ['language:classical'] } });

        expect(ofSpecies().getByText(/\+30.*Мова \(Класична\)/)).toBeVisible();
    });

    it('steps a career skill within three advances', () => {
        const { careerSkills } = mount({ career: { counts: { stealth: 3 } } });

        fireEvent.click(more('Верхова їзда'));

        expect(careerSkills.step).toHaveBeenCalledExactlyOnceWith('ride', 1, 3);
        expect(less('Верхова їзда')).toBeDisabled();
        expect(more('Скритність')).toBeDisabled();
        expect(less('Скритність')).toBeEnabled();
        expect(ofCareer().getByText('3 / 8')).toBeInTheDocument();
    });

    it('a species pick takes one of the three advances', () => {
        const { careerSkills } = mount({
            species: { picked: ['athletics'] },
            career: { counts: { athletics: 2 } },
        });

        expect(ofCareer().getByText('+5 від виду')).toBeInTheDocument();
        expect(more('Атлетика')).toBeDisabled();

        fireEvent.click(less('Атлетика'));

        expect(careerSkills.step).toHaveBeenCalledExactlyOnceWith(
            'athletics',
            -1,
            2
        );
    });

    it('marks the skill that is over its limit after a later species pick', () => {
        mount({
            species: { picked: ['athletics'] },
            career: { counts: { athletics: 3 } },
        });

        const [athletics, stealth] = ofCareer().getAllByRole('listitem');

        expect(athletics).toHaveAttribute('data-over', 'true');
        expect(stealth).not.toHaveAttribute('data-over');
    });

    it('eight advances spent: nothing more can be added', () => {
        mount({ career: { counts: { athletics: 3, stealth: 3, ride: 2 } } });

        expect(ofCareer().getByText('8 / 8')).toBeInTheDocument();

        for (const name of ['Атлетика', 'Скритність', 'Верхова їзда'])
            expect(more(name)).toBeDisabled();

        expect(less('Верхова їзда')).toBeEnabled();
    });

    it('a career with two skills asks only for the advances that fit', () => {
        mount({
            species: { picked: ['athletics'] },
            career: {
                options: ['athletics', 'stealth'],
                counts: { athletics: 2, stealth: 3 },
            },
        });

        expect(ofCareer().getByText('5 / 5')).toBeInTheDocument();
        expect(more('Атлетика')).toBeDisabled();
        expect(more('Скритність')).toBeDisabled();
    });

    it('without a career asks for one, the species part still works', () => {
        const { speciesSkills } = mount({
            careerId: '',
            career: { options: [] },
        });

        expect(screen.getByText("Спершу кар'єра")).toBeInTheDocument();
        expect(
            screen.queryByRole('region', { name: "Навички кар'єри" })
        ).toBeNull();

        fireEvent.click(skill('Витримка'));

        expect(speciesSkills.toggle).toHaveBeenCalledWith('cool', 5);
    });

    it('does not ask for a career that is already chosen but has no skills', () => {
        mount({ career: { options: [] } });

        expect(screen.queryByText("Спершу кар'єра")).toBeNull();
        expect(screen.getByText("Кар'єра без навичок")).toBeInTheDocument();
    });

    it('a species without skills of its own leaves only the career part', () => {
        mount({ species: { count: 0, options: [] } });

        expect(
            screen.queryByRole('region', { name: 'Навички виду' })
        ).toBeNull();
        expect(more('Атлетика')).toBeEnabled();
    });
});

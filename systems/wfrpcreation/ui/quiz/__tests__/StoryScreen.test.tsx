// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StoryScreen } from '../StoryScreen';
import { makeForm } from './make-form';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { mulberry32 } from '@/lib/utils/common/rng';
import { useStoryQuiz } from '@/systems/wfrp/hooks/creation/useStoryQuiz';
import { useWfrpIdentityDraft } from '@/systems/wfrp/hooks/creation/useWfrpIdentityDraft';
import { STORY_BLOCKS } from '@/systems/wfrp/rules/creation/story/types';

enableRealIntl();
afterEach(cleanup);

type Over = NonNullable<Parameters<typeof makeForm>[0]>;

const rng = mulberry32(1);

/** The screen over the real story and identity hooks */
function Live() {
    const story = useStoryQuiz({ rng });

    const { view, applyStory } = useWfrpIdentityDraft({ story });

    return (
        <StoryScreen
            form={makeForm({
                story: { ...story, leave: () => void applyStory() },
                identity: view,
            })}
        />
    );
}

const mount = (over: Over = {}) => {
    const form = makeForm({
        ...over,
        story: { blocks: STORY_BLOCKS, ...over.story },
    });

    return { form, ...render(<StoryScreen form={form} />) };
};

const parts = () => within(screen.getByRole('navigation'));

const part = (name: string) =>
    parts().getByRole('button', { name: new RegExp(`^${name}`) });

const open = (name: string) => fireEvent.click(part(name));

const openBiography = () => open('Біографія та цілі');

const answer = (question: string) =>
    screen.getByRole('textbox', { name: question });

const biography = () =>
    screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Біографія' });

const type = (el: HTMLElement, value: string) =>
    fireEvent.change(el, { target: { value } });

describe('StoryScreen', () => {
    it('opens on the first part and counts the answers of each', () => {
        mount({ story: { answers: { origin: 'Порт', friends: ' ' } } });

        expect(
            screen.getByRole('heading', { name: 'Походження' })
        ).toBeInTheDocument();
        expect(answer('Звідки ти родом?')).toHaveValue('Порт');
        expect(part('Походження')).toHaveTextContent('1 / 3');
        expect(part('Походження')).toHaveTextContent('Порт');
        expect(part('Люди')).toHaveTextContent('0 / 3');
    });

    it('takes an answer or rolls one for the question', () => {
        const { form } = mount();

        type(answer('Хто твоя родина?'), 'Рибалки');

        expect(form.story.set).toHaveBeenCalledWith('family', 'Рибалки');

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Кинути кубик Хто твоя родина?',
            })
        );

        expect(form.story.roll).toHaveBeenCalledExactlyOnceWith('family');
    });

    it('the dice spin over the answer', () => {
        mount({
            story: { answers: { origin: 'Порт' } },
            shown: (key, final) =>
                key === 'story-origin' ? 'крутиться' : final,
        });

        expect(answer('Звідки ти родом?')).toHaveValue('крутиться');
        expect(part('Походження')).toHaveTextContent('крутиться');
    });

    it('rolls the rest', () => {
        const { form } = mount();

        fireEvent.click(screen.getByRole('button', { name: 'Кинути решту' }));

        expect(form.story.rollAll).toHaveBeenCalledTimes(1);
    });

    it('hands the answers over when the step closes', () => {
        const { form, unmount } = mount();

        expect(form.story.leave).not.toHaveBeenCalled();

        unmount();

        expect(form.story.leave).toHaveBeenCalledTimes(1);
    });

    it('answers are in the biography and the goals after another part opens', () => {
        render(<Live />);
        type(answer('Звідки ти родом?'), 'Порт на річці');
        open('Характер і мета');
        type(answer('Далека мета'), 'Знайти брата');
        openBiography();

        expect(biography().value).toContain('Порт на річці');
        expect(
            within(screen.getByRole('complementary')).getByText('Знайти брата')
        ).toBeInTheDocument();
    });

    it('a roll from the biography writes it at once', () => {
        render(<Live />);
        openBiography();

        expect(biography()).toHaveValue('');

        fireEvent.click(screen.getByRole('button', { name: 'Кинути решту' }));

        expect(biography()).not.toHaveValue('');
        expect(part('Походження')).toHaveTextContent('3 / 3');
    });

    it('the biography is edited by hand; the story replaces it only on request', () => {
        const replace = vi.fn();

        const { form } = mount();

        openBiography();
        type(biography(), 'Своє');

        expect(form.identity.set).toHaveBeenCalledWith({ background: 'Своє' });
        expect(screen.queryByText(/^Замінити біографію/)).toBeNull();

        cleanup();
        mount({
            identity: { quiz: { truncated: false, canReplace: true, replace } },
        });
        openBiography();
        fireEvent.click(screen.getByText(/^Замінити біографію/));

        expect(replace).toHaveBeenCalledTimes(1);
    });

    it('warns that a long story is cut', () => {
        mount({
            identity: {
                quiz: { truncated: true, canReplace: false, replace: vi.fn() },
            },
        });
        openBiography();

        expect(screen.getByText(/обрізано до 4000/)).toBeInTheDocument();
    });

    it.each([
        [4, false],
        [5, true],
    ])('with %i goals the add button is closed: %s', (count, closed) => {
        mount({
            identity: {
                values: {
                    name: 'Ансель',
                    goals: Array.from({ length: count }, (_, i) => ({
                        text: `g${i}`,
                        kind: 'personal' as const,
                    })),
                },
            },
        });
        openBiography();
        type(screen.getByRole('textbox', { name: 'Особиста мета' }), 'нова');

        expect(
            screen
                .getByRole('button', { name: 'Додати ціль' })
                .hasAttribute('disabled')
        ).toBe(closed);
    });

    it('has no alignment: the system has none', () => {
        mount();
        openBiography();

        expect(screen.queryByText('Світогляд')).toBeNull();
        expect(screen.queryByRole('combobox')).toBeNull();
    });
});

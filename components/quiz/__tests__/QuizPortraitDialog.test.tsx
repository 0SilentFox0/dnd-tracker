// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuizPortraitDialog } from '../QuizPortraitDialog';

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';

afterEach(cleanup);

const Icon = () => null;

const open = (props: Partial<Parameters<typeof QuizPortraitDialog>[0]> = {}) => {
    const onChange = vi.fn();

    renderWithConfirm(
        <QuizPortraitDialog
            open
            onOpenChange={vi.fn()}
            value=""
            photo={{}}
            onChange={onChange}
            {...props}
        />
    );

    return { onChange };
};

const button = (name: string) => screen.getByRole('button', { name });

describe('QuizPortraitDialog', () => {
    it('sets a photo by link; a broken link stays in the field and is not a photo', () => {
        const { onChange } = open();

        const field = screen.getByLabelText('characterQuiz.photo.link');

        const type = (value: string) =>
            fireEvent.change(field, { target: { value } });

        type('htt');
        expect(onChange).not.toHaveBeenCalled();
        expect(field).toHaveValue('htt');
        expect(screen.getByRole('alert').textContent).toBe(
            'common.iconUrl.invalid'
        );
        expect(screen.queryByText('characterQuiz.photo.remove')).toBeNull();

        type('https://a.b/c.png');
        expect(onChange).toHaveBeenLastCalledWith('https://a.b/c.png');
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('typing a link and erasing it leaves the uploaded photo alone', () => {
        const { onChange } = open({ value: 'data:image/png;base64,AAAA' });

        const field = screen.getByLabelText('characterQuiz.photo.link');

        fireEvent.change(field, { target: { value: 'h' } });
        expect(field).toHaveValue('h');
        fireEvent.change(field, { target: { value: '' } });

        expect(onChange).not.toHaveBeenCalled();
    });

    it('keeps an uploaded photo out of the link field and lets remove it', () => {
        const { onChange } = open({ value: 'data:image/png;base64,AAAA' });

        expect(screen.getByLabelText('characterQuiz.photo.link')).toHaveValue(
            ''
        );
        fireEvent.click(button('characterQuiz.photo.remove'));
        expect(onChange).toHaveBeenCalledWith('');
    });

    it('has nothing to remove while the race art is shown', () => {
        open({ photo: { src: '/race.webp' } });

        expect(
            document.querySelector('.quiz-portrait-photo img')
        ).not.toBeNull();
        expect(screen.queryByText('characterQuiz.photo.remove')).toBeNull();
    });

    it('runs the extra actions and respects their disabled state', () => {
        const random = vi.fn();

        const ai = vi.fn();

        open({
            actions: [
                { id: 'random', label: 'random', icon: Icon, onClick: random },
                { id: 'ai', label: 'ai', icon: Icon, disabled: true, onClick: ai },
            ],
        });

        fireEvent.click(button('random'));
        fireEvent.click(button('ai'));

        expect(random).toHaveBeenCalledOnce();
        expect(ai).not.toHaveBeenCalled();
    });
});

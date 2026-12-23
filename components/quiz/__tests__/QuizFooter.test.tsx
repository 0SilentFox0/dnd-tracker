// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuizFooter, type QuizNav } from '../QuizFooter';

afterEach(cleanup);

const TEXTS: Record<string, string> = {
    name: 'Enter a name',
    career: 'Pick a career',
};

const mount = (
    over: Partial<QuizNav> = {},
    props: Partial<Parameters<typeof QuizFooter>[0]> = {}
) => {
    const nav: QuizNav = {
        isFirst: false,
        isLast: false,
        canCreate: false,
        missing: [{ questionId: 'name' }],
        back: vi.fn(),
        next: vi.fn(),
        ...over,
    };

    render(
        <QuizFooter
            nav={nav}
            missingLabel={(id) => TEXTS[id]}
            revealed={false}
            action={{ label: 'Create', pendingLabel: 'Saving', pending: false }}
            cancelHref="/list"
            {...props}
        />
    );

    return nav;
};

const button = (name: string) => screen.getByRole('button', { name });

describe('QuizFooter', () => {
    it('the last step names what is missing and keeps the blocked action clickable', () => {
        mount({ isLast: true });

        expect(button('Create')).toHaveAttribute('aria-disabled', 'true');
        expect(button('Create')).toBeEnabled();
        expect(screen.getByText('Enter a name')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('one question with several gaps is named once', () => {
        mount({
            isLast: true,
            missing: ['name', 'career', 'career'].map((questionId) => ({
                questionId,
            })),
        });

        expect(
            screen.getByText('Enter a name · Pick a career')
        ).toBeInTheDocument();
    });

    it('the first step leaves through the cancel link instead of a Back button', () => {
        mount({ isFirst: true });

        expect(
            screen.getByRole('link', { name: 'common.actions.cancel' })
        ).toHaveAttribute('href', '/list');
        expect(
            screen.queryByRole('button', { name: 'characterQuiz.back' })
        ).toBeNull();
    });

    it('a middle step walks both ways and stays quiet until the gaps are revealed', () => {
        const nav = mount();

        expect(screen.queryByText('Enter a name')).toBeNull();

        fireEvent.click(button('characterQuiz.back'));
        fireEvent.click(button('characterQuiz.continue'));

        expect(nav.back).toHaveBeenCalledOnce();
        expect(nav.next).toHaveBeenCalledOnce();

        cleanup();
        mount({}, { revealed: true });

        expect(screen.getByRole('alert')).toHaveTextContent('Enter a name');
    });

    it('a complete hero has nothing left to name and an unblocked action', () => {
        mount({ isLast: true, canCreate: true, missing: [] });

        expect(button('Create')).not.toHaveAttribute('aria-disabled');
        expect(button('Create')).not.toHaveAttribute('title');
    });
});

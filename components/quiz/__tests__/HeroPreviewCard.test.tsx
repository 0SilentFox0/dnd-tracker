// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { HeroPreviewCard } from '@/components/quiz/HeroPreviewCard';
import type { HeroPreview } from '@/types/characters/quiz';

afterEach(cleanup);

const score = (key: string, value: number, mod?: number) => ({
    key,
    labelKey: `terms.${key}`,
    value,
    mod,
});

const preview: HeroPreview = {
    name: '',
    race: 'Human',
    className: '',
    background: '',
    scores: [
        score('strength', 16, 3),
        score('dexterity', 8, -1),
        score('constitution', 10, 0),
        score('intelligence', 10, 0),
        score('wisdom', 12, 1),
        score('charisma', 13, 1),
    ],
};

const placeholders = { name: 'Unnamed', empty: 'Not chosen' };

describe('HeroPreviewCard', () => {
    it('shows the name placeholder for an empty name', () => {
        render(
            <HeroPreviewCard
                preview={preview}
                placeholders={placeholders}
                facts={[{ text: 'Human' }, { text: '' }, { text: '' }]}
            />
        );
        expect(screen.getByText('Unnamed')).toBeInTheDocument();
    });

    it('shows the empty label for unset facts', () => {
        render(
            <HeroPreviewCard
                preview={preview}
                placeholders={placeholders}
                facts={[{ text: 'Human' }, { text: '' }, { text: '' }]}
            />
        );
        expect(screen.getAllByText('Not chosen')).toHaveLength(2);
    });

    it('renders only the given facts', () => {
        render(
            <HeroPreviewCard
                preview={preview}
                placeholders={placeholders}
                facts={[{ text: 'Knight' }]}
            />
        );
        expect(screen.getByText('Knight')).toBeInTheDocument();
        expect(screen.queryByText('Not chosen')).toBeNull();
    });

    it('renders six scores with signed modifiers', () => {
        render(
            <HeroPreviewCard
                preview={preview}
                placeholders={placeholders}
                facts={[{ text: 'Human' }, { text: '' }, { text: '' }]}
            />
        );
        expect(screen.getAllByTestId('quiz-score')).toHaveLength(6);
        expect(screen.getByText('terms.strength')).toBeInTheDocument();
        expect(screen.getByText('+3')).toBeInTheDocument();
        expect(screen.getByText('-1')).toBeInTheDocument();
        expect(document.querySelector('[data-many]')).toBeNull();
    });

    it('fits ten scores without modifiers into the grid for many scores', () => {
        const { container } = render(
            <HeroPreviewCard
                preview={{
                    ...preview,
                    scores: Array.from({ length: 10 }, (_, i) =>
                        score(`c${i}`, 30 + i)
                    ),
                }}
                placeholders={placeholders}
                facts={[]}
            />
        );

        expect(screen.getAllByTestId('quiz-score')).toHaveLength(10);
        expect(container.querySelector('.quiz-score-mod')).toBeNull();
        expect(container.textContent).not.toContain('+');
        expect(container.querySelector('.quiz-scores')).toHaveAttribute(
            'data-many'
        );
    });

    it('shows the heading of the scores only with scores under it', () => {
        const card = (scores: HeroPreview['scores']) => (
            <HeroPreviewCard
                preview={{ ...preview, scores }}
                placeholders={placeholders}
                facts={[]}
                scoresTitle="Scores"
            />
        );

        const { rerender } = render(card(preview.scores));

        expect(screen.getByText('Scores')).toBeInTheDocument();

        rerender(card([]));

        expect(screen.queryByText('Scores')).toBeNull();
    });

    it('counts the features in their heading, an empty list has no number', () => {
        const card = (titles: string[]) => (
            <HeroPreviewCard
                preview={preview}
                placeholders={placeholders}
                facts={[]}
                features={{
                    title: 'Traits',
                    empty: 'None yet',
                    items: titles.map((title) => ({
                        id: title,
                        title,
                        text: '',
                        source: 'race',
                    })),
                }}
            />
        );

        const { rerender } = render(card(['Keen Senses', 'Brave']));

        expect(
            screen.getByRole('heading', { name: 'Traits · 2' })
        ).toBeInTheDocument();

        rerender(card([]));

        expect(
            screen.getByRole('heading', { name: 'Traits' })
        ).toBeInTheDocument();
    });
});

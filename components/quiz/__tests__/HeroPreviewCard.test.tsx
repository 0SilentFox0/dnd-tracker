// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { HeroPreviewCard } from '@/components/quiz/HeroPreviewCard';
import type { HeroPreview } from '@/types/quiz';

afterEach(cleanup);

const preview: HeroPreview = {
    name: '',
    race: 'Human',
    className: '',
    background: '',
    scores: [
        { key: 'strength', value: 16, mod: 3 },
        { key: 'dexterity', value: 8, mod: -1 },
        { key: 'constitution', value: 10, mod: 0 },
        { key: 'intelligence', value: 10, mod: 0 },
        { key: 'wisdom', value: 12, mod: 1 },
        { key: 'charisma', value: 13, mod: 1 },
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
                abilityLabel={(k) => k.slice(0, 3)}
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
                abilityLabel={(k) => k.slice(0, 3)}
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
                abilityLabel={(k) => k}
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
                abilityLabel={(k) => k.slice(0, 3)}
            />
        );
        expect(screen.getAllByTestId('quiz-score')).toHaveLength(6);
        expect(screen.getByText('+3')).toBeInTheDocument();
        expect(screen.getByText('-1')).toBeInTheDocument();
        expect(document.querySelector('[data-many]')).toBeNull();
    });

    it('fits ten scores without modifiers into the grid for many scores', () => {
        const { container } = render(
            <HeroPreviewCard
                preview={{
                    ...preview,
                    scores: Array.from({ length: 10 }, (_, i) => ({
                        key: `c${i}`,
                        value: 30 + i,
                    })),
                }}
                placeholders={placeholders}
                facts={[]}
                abilityLabel={(k) => k}
            />
        );

        expect(screen.getAllByTestId('quiz-score')).toHaveLength(10);
        expect(container.querySelector('.quiz-score-mod')).toBeNull();
        expect(container.textContent).not.toContain('+');
        expect(container.querySelector('.quiz-scores')).toHaveAttribute(
            'data-many'
        );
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
                abilityLabel={(k) => k}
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

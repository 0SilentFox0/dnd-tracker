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
    });
});

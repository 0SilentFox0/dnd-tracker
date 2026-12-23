// @vitest-environment happy-dom

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { HeroPreviewCard } from '../HeroPreviewCard';

describe('HeroPreviewCard portrait size', () => {
    afterEach(cleanup);

    it.each([
        [true, '64'],
        [false, '320'],
    ])('rolling=%s asks for a %spx portrait', (portraitRolling, width) => {
        const { container } = render(
            <HeroPreviewCard
                preview={{
                    name: '',
                    race: '',
                    className: '',
                    background: '',
                    scores: [],
                }}
                portrait="https://x/a.webp"
                portraitRolling={portraitRolling}
                placeholders={{ name: 'n', empty: 'e' }}
                facts={[]}
                abilityLabel={(k) => k}
            />
        );

        expect(container.querySelector('img')).toHaveAttribute('width', width);
    });
});

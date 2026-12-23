// @vitest-environment happy-dom

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { HeroPreviewCard } from '../HeroPreviewCard';

describe('HeroPreviewCard portrait size', () => {
    afterEach(cleanup);

    it.each([
        [true, '64'],
        [false, '512'],
    ])('rolling=%s asks for a %spx portrait', (rolling, width) => {
        const { container } = render(
            <HeroPreviewCard
                preview={{
                    name: '',
                    race: '',
                    className: '',
                    background: '',
                    scores: [],
                }}
                portrait={{ src: 'https://x/a.webp', rolling }}
                placeholders={{ name: 'n', empty: 'e' }}
                facts={[]}
                abilityLabel={(k) => k}
            />
        );

        expect(container.querySelector('img')).toHaveAttribute('width', width);
    });
});

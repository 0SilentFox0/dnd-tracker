// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MapThumbnail } from '../MapThumbnail';

afterEach(cleanup);

describe('MapThumbnail', () => {
    it('renders nothing without a baked url', () => {
        const { container } = render(<MapThumbnail src={null} />);

        expect(container.firstChild).toBeNull();
    });

    it('renders a lazy, size-hinted image for a baked url', () => {
        const { container } = render(
            <MapThumbnail src="/battle-maps/a.webp" />
        );

        const img = container.querySelector('img');

        expect(img?.getAttribute('loading')).toBe('lazy');
        expect(img?.getAttribute('sizes')).toBe(
            '(max-width: 640px) 100vw, 320px'
        );
        expect(img?.getAttribute('alt')).toBe('');
    });
});

// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';

const SUPABASE_ICON =
    'https://mpvcaxsukbwzgrbvzmjj.supabase.co/storage/v1/object/public/spell-icons/fireball.png';

describe('OptimizedImage', () => {
    afterEach(cleanup);

    it('іконку з Supabase Storage віддає через оптимізатор Next (кеш Vercel замість egress Supabase)', () => {
        render(
            <OptimizedImage
                src={SUPABASE_ICON}
                alt="fireball"
                width={48}
                height={48}
            />
        );

        expect(screen.getByAltText('fireball').getAttribute('src')).toContain(
            '/_next/image'
        );
    });

    it('a map shipped in /public is resized too, unless its own size is asked for', () => {
        const src = '/battle-maps/demo-briarwood.jpg';

        const { rerender } = render(
            <OptimizedImage src={src} alt="map" width={96} height={96} />
        );

        expect(screen.getByAltText('map').getAttribute('src')).toContain(
            '/_next/image'
        );

        rerender(
            <OptimizedImage
                src={src}
                alt="map"
                width={96}
                height={96}
                onNaturalSize={() => {}}
            />
        );

        expect(screen.getByAltText('map').getAttribute('src')).toBe(src);
    });

    it('зовнішню картинку віддає напряму, без оптимізатора', () => {
        const src = 'https://example.com/a.png';

        render(
            <OptimizedImage src={src} alt="external" width={48} height={48} />
        );

        expect(screen.getByAltText('external').getAttribute('src')).toBe(src);
    });

    it('fallback={null} при помилці завантаження нічого не рендерить', () => {
        render(
            <OptimizedImage
                src="https://example.com/broken.png"
                alt="broken"
                width={48}
                height={48}
                fallback={null}
            />
        );

        fireEvent.error(screen.getByAltText('broken'));

        expect(screen.queryByAltText('broken')).toBeNull();
    });

    it("після помилки нова адреса знову показує картинку (прев'ю під час введення URL)", () => {
        const { rerender } = render(
            <OptimizedImage
                src="https://example.com/h"
                alt="preview"
                width={48}
                height={48}
                fallback={null}
            />
        );

        fireEvent.error(screen.getByAltText('preview'));

        rerender(
            <OptimizedImage
                src="https://example.com/icon.png"
                alt="preview"
                width={48}
                height={48}
                fallback={null}
            />
        );

        expect(screen.getByAltText('preview')).toBeInTheDocument();
    });
});

// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ArtBackdrop, ArtCard } from '@/components/hud/ArtCard';

const card = (image?: { src: string; sizes: string }) => (
    <ArtCard
        href="/somewhere"
        art={<ArtBackdrop accent="#123456" image={image} />}
        title="Title"
        hint="Hint"
        footer="Footer"
    />
);

afterEach(cleanup);

describe('ArtCard', () => {
    it('is a link with its texts', () => {
        render(card());

        const link = screen.getByRole('link');

        expect(link).toHaveAttribute('href', '/somewhere');
        expect(link.textContent).toBe('TitleHintFooter');
    });

    it('renders only the accent glow without art', () => {
        const { container } = render(card());

        expect(container.querySelector('img')).toBeNull();
        expect(
            container
                .querySelector<HTMLElement>('[style]')
                ?.style.getPropertyValue('--group-accent')
        ).toBe('#123456');
    });

    it('renders the picture when there is one', () => {
        const { container } = render(
            card({ src: '/rules/groups/combat.webp', sizes: '100px' })
        );

        expect(container.querySelector('img')).not.toBeNull();
    });
});

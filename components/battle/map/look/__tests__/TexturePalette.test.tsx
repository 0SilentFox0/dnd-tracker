// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { TexturePalette } from '../TexturePalette';

import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

function palette(target: 'floor' | 'wall') {
    return render(
        <IntlWrapper locale="en">
            <TexturePalette target={target} selected="1" onSelect={() => undefined} />
        </IntlWrapper>
    );
}

const badgeIn = (container: HTMLElement, title: string) =>
    container
        .querySelector(`button[title="${title}"]`)
        ?.querySelector('[role="img"][aria-label="Animated"]');

describe('TexturePalette animated badge', () => {
    it('marks animated lava and water swatches and leaves stone plain', () => {
        const { container } = palette('floor');

        expect(badgeIn(container, 'Lava (variant 1)')).toBeTruthy();
        expect(badgeIn(container, 'Deep water (variant 1)')).toBeTruthy();
        expect(badgeIn(container, 'Stone floor')).toBeFalsy();
    });

    it('badges exactly the animated floor materials', () => {
        const { container } = palette('floor');

        const animated = FLOOR_MATERIALS.filter((m) => m.animation).length;

        expect(container.querySelectorAll('[role="img"]')).toHaveLength(animated);
    });

    it('has no badges on wall swatches', () => {
        const { container } = palette('wall');

        expect(container.querySelectorAll('[role="img"]')).toHaveLength(0);
    });
});

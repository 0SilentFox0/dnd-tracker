// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FloorMaterialPicker } from '../FloorMaterialPicker';

import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

const tileButtons = (root: HTMLElement) =>
    [...root.querySelectorAll('button[title]')];

describe('FloorMaterialPicker', () => {
    it('категорії звужують список, «Усі» повертає його', () => {
        const { container, getByRole } = render(
            <FloorMaterialPicker selected={0} onSelect={vi.fn()} />
        );

        const all = tileButtons(container).length;

        fireEvent.click(getByRole('button', { name: 'Текстури' }));

        const textures = tileButtons(container).length;

        expect(textures).toBeGreaterThan(0);
        expect(textures).toBeLessThan(all);

        fireEvent.click(getByRole('button', { name: 'Усі' }));

        expect(tileButtons(container)).toHaveLength(all);
    });

    it('badges exactly the animated floor materials', () => {
        const { container } = render(
            <FloorMaterialPicker selected={0} onSelect={vi.fn()} />
        );

        const animated = FLOOR_MATERIALS.filter((m) => m.animation).length;

        const badges = container.querySelectorAll('button[title] [role="img"]');

        expect(animated).toBeGreaterThan(0);
        expect(badges).toHaveLength(animated);
    });
});

// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FloorMaterialPicker } from '../FloorMaterialPicker';

import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';
import { textureGroupOf } from '@/lib/constants/map-art/texture-groups';
import { TILE_CATALOG } from '@/lib/constants/tilesets/catalog';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

describe('FloorMaterialPicker', () => {
    it('groups textures and opens only the group of the selected item', () => {
        const stone = FLOOR_MATERIALS[0];

        const { container, getByRole } = render(
            <FloorMaterialPicker selected={stone.code} onSelect={vi.fn()} />
        );

        const trigger = (name: string) =>
            getByRole('button', { name: new RegExp(`^${name}\\s\\d+$`) });

        expect(trigger('Камінь').getAttribute('aria-expanded')).toBe('true');
        expect(trigger('Ґрунт і пісок').getAttribute('aria-expanded')).toBe('false');
        expect(container.querySelector('[aria-pressed="true"]')).toBeTruthy();

        fireEvent.click(trigger('Ґрунт і пісок'));

        expect(trigger('Ґрунт і пісок').getAttribute('aria-expanded')).toBe('true');
    });

    it('search opens every group with matches and hides the rest', () => {
        const { getByRole, queryByRole } = render(
            <FloorMaterialPicker selected={0} onSelect={vi.fn()} />
        );

        fireEvent.change(getByRole('searchbox'), { target: { value: 'лав' } });

        expect(
            getByRole('button', { name: /^Вогонь і попіл\s\d+$/ }).getAttribute(
                'aria-expanded'
            )
        ).toBe('true');
        expect(queryByRole('button', { name: /^Камінь\s\d+$/ })).toBeNull();
    });

    it('badges exactly the animated floor materials', () => {
        const { container } = render(
            <FloorMaterialPicker selected={0} onSelect={vi.fn()} />
        );

        const animated = FLOOR_MATERIALS.filter(
            (m) =>
                m.animation &&
                textureGroupOf(TILE_CATALOG.find((t) => t.id === m.code)!) !== 'water'
        ).length;

        const badges = container.querySelectorAll('button[title] [role="img"]');

        expect(animated).toBeGreaterThan(0);
        expect(badges).toHaveLength(animated);
    });

    it('keeps water textures out of the generic picker and shows only them in water mode', () => {
        const land = render(<FloorMaterialPicker selected={0} onSelect={vi.fn()} />);

        expect(land.queryByRole('button', { name: /^Вода\s\d+$/ })).toBeNull();
        land.unmount();

        const water = render(<FloorMaterialPicker water selected={0} onSelect={vi.fn()} />);

        expect(water.getByRole('button', { name: /^Вода\s\d+$/ })).toBeTruthy();
        expect(water.queryByRole('button', { name: /^Камінь\s\d+$/ })).toBeNull();
    });
});

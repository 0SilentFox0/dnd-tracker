// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LocationEditorToolbar } from '../LocationEditorToolbar';

import { render } from '@/components/ui/__tests__/uk-intl';

vi.mock('../table/TableInsertPicker', () => ({
    TableInsertPicker: () => null,
}));

afterEach(cleanup);

describe('LocationEditorToolbar', () => {
    it('sticks to the top of the scroll container on an opaque themed surface', () => {
        const { container } = render(
            <LocationEditorToolbar
                editor={null}
                image={{ busy: false, onInsert: vi.fn() }}
            />
        );

        const bar = container.querySelector(
            '[data-slot="location-editor-bar"]'
        ) as HTMLElement;

        expect(bar.className).toContain('sticky');
        // cancels the sheet body's p-4 so the bar meets the header row
        expect(bar.className).toContain('-top-4');
        expect(bar.className).toContain('bg-hud-panel');
        expect(bar.className).toContain('z-10');
        expect(bar.className).toContain('-mx-5');
        expect(bar.className).not.toMatch(/bg-hud-panel\/|rounded/);
    });
});

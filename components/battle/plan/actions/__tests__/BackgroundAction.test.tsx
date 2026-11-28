// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/hud/fonts', () => ({
    hudFontClassName: '',
    HUD_SURFACE: 'hud-surface',
}));

vi.mock('@/components/ui/select-field', () =>
    import('@/components/ui/__tests__/select-field-mock')
);

vi.mock('@/components/common/fields/ImageUpload', () => ({
    ImageUpload: () => <div data-testid="upload" />,
}));

const picker = vi.hoisted(() => ({
    maps: [{ id: 'm1', name: 'Cave' }],
    pick: vi.fn(),
}));

vi.mock('@/lib/hooks/battle-maps', () => ({
    useMapBackgroundPicker: () => picker,
}));

import { BackgroundAction } from '../BackgroundAction';

import type { PlanRoster } from '@/lib/hooks/battles';
import { render } from '@/lib/i18n/test/render-uk';

vi.unmock('next-intl');

const roster: PlanRoster = {
    entries: [],
    reserve: [],
    nameOf: () => '',
    isPrepared: true,
    map: null,
};

const mount = (onChange = vi.fn()) => {
    render(
        <BackgroundAction
            action={{ type: 'background', url: '' }}
            roster={roster}
            campaignId="c1"
            issues={[]}
            onChange={onChange}
        />
    );

    return onChange;
};

afterEach(() => {
    cleanup();
    picker.pick.mockReset();
});

describe('BackgroundAction', () => {
    it('sets the url from a library map', async () => {
        picker.pick.mockReturnValue('https://x.test/a.webp');

        const onChange = mount();

        fireEvent.change(screen.getByLabelText('Або з бібліотеки мап'), {
            target: { value: 'm1' },
        });

        await waitFor(() =>
            expect(onChange).toHaveBeenCalledWith({
                type: 'background',
                url: 'https://x.test/a.webp',
            })
        );
    });

    it('does not change the action when the pick has no url', async () => {
        picker.pick.mockReturnValue(null);

        const onChange = mount();

        fireEvent.change(screen.getByLabelText('Або з бібліотеки мап'), {
            target: { value: 'm1' },
        });

        await waitFor(() => expect(picker.pick).toHaveBeenCalledWith('m1'));
        expect(onChange).not.toHaveBeenCalled();
    });
});

// @vitest-environment happy-dom

import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapMoveColorPanel } from '../MapMoveColorPanel';

import type { MapMoveColorTool } from '@/lib/hooks/battle';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render as renderUk } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

const tool = (over: Partial<MapMoveColorTool> = {}): MapMoveColorTool => ({
    active: true,
    toggle: vi.fn(),
    close: vi.fn(),
    current: null,
    pending: false,
    choose: vi.fn(),
    ...over,
});

describe('MapMoveColorPanel', () => {
    it('swatches are named toggle buttons that choose their hex', () => {
        const t = tool({ current: '#38d6e8' });

        const { getByRole } = renderUk(<MapMoveColorPanel tool={t} />);

        expect(
            getByRole('button', { name: 'Блакитний' }).getAttribute(
                'aria-pressed'
            )
        ).toBe('true');
        expect(
            getByRole('button', { name: 'Червоний' }).getAttribute(
                'aria-pressed'
            )
        ).toBe('false');

        fireEvent.click(getByRole('button', { name: 'Червоний' }));
        expect(t.choose).toHaveBeenCalledWith('#ff5d5d');
    });

    it('reset is disabled on the theme colour and clears otherwise', () => {
        const idle = renderUk(<MapMoveColorPanel tool={tool()} />);

        expect(
            (
                idle.getByRole('button', {
                    name: 'Скинути до теми',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true);
        cleanup();

        const t = tool({ current: '#ff5d5d' });

        const { getByRole } = renderUk(<MapMoveColorPanel tool={t} />);

        fireEvent.click(getByRole('button', { name: 'Скинути до теми' }));
        expect(t.choose).toHaveBeenCalledWith(null);
    });

    it('swatches are disabled while a request is pending', () => {
        const { getByRole } = renderUk(
            <MapMoveColorPanel tool={tool({ pending: true })} />
        );

        expect(
            (getByRole('button', { name: 'Синій' }) as HTMLButtonElement)
                .disabled
        ).toBe(true);
    });
});

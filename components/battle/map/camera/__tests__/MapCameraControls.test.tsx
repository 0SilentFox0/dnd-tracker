// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapCameraControls } from '../MapCameraControls';

import {
    CAMERA_CONTROLS_RESERVE_REM,
    INITIATIVE_WIDTH_CLASS,
    TOP_BAR_RESERVE_REM,
} from '@/components/battle/scene/layout/initiative-width';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

describe('MapCameraControls', () => {
    it('labels zoom buttons, calls controls, and hides recenter without a target', () => {
        const onZoomIn = vi.fn();

        const onZoomOut = vi.fn();

        const onRecenter = vi.fn();

        const { getByRole, queryByRole } = render(
            <MapCameraControls
                onZoomIn={onZoomIn}
                onZoomOut={onZoomOut}
                onRecenter={onRecenter}
                zoom={1.25}
                canRecenter={false}
                userMoved={false}
                phone={false}
            />
        );

        fireEvent.click(getByRole('button', { name: 'Збільшити мапу' }));
        fireEvent.click(getByRole('button', { name: 'Зменшити мапу' }));
        expect(onZoomIn).toHaveBeenCalledOnce();
        expect(onZoomOut).toHaveBeenCalledOnce();
        expect(queryByRole('button', { name: 'До себе' })).toBeNull();
        expect(getByRole('status').textContent).toBe('125%');
    });

    it('keeps the full control group within the width the initiative bar reserves', () => {
        const { container, getAllByRole } = render(
            <MapCameraControls
                onZoomIn={vi.fn()}
                onZoomOut={vi.fn()}
                onRecenter={vi.fn()}
                zoom={2}
                canRecenter
                userMoved
                phone={false}
            />
        );

        const buttons = getAllByRole('button');

        expect(buttons).toHaveLength(3);

        // 12px gap + 3 buttons (40px) + 48px zoom label = 180px = 11.25rem
        expect(CAMERA_CONTROLS_RESERVE_REM).toBeGreaterThanOrEqual(11.25);
        expect(INITIATIVE_WIDTH_CLASS).toContain(
            `--hud-side-w,0px)+${CAMERA_CONTROLS_RESERVE_REM}rem`
        );
        expect(INITIATIVE_WIDTH_CLASS).toContain(
            `max(${TOP_BAR_RESERVE_REM}rem,`
        );
        expect(container.firstElementChild).not.toBeNull();
    });

    it('writes the initiative width out in full, so that Tailwind emits it', () => {
        const source = readFileSync(
            'components/battle/scene/layout/initiative-width.ts',
            'utf8'
        );

        expect(source).toContain(`'${INITIATIVE_WIDTH_CLASS}'`);
    });
});

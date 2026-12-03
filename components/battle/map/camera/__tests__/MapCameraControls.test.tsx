// @vitest-environment happy-dom
import { fireEvent } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { MapCameraControls } from '../MapCameraControls';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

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

        const layout = readFileSync(
            join(
                process.cwd(),
                'components/battle/scene/layout/DesktopBattleLayout.tsx'
            ),
            'utf8'
        );

        // 12px gap + 3 buttons (40px) + 48px zoom label = 180px = 11.25rem <= reserve
        expect(layout).toContain('--hud-side-w,0px)+11.5rem');
        expect(container.firstElementChild).not.toBeNull();
    });
});

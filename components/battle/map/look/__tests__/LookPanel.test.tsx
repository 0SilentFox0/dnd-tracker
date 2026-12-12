// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LookPanel } from '../LookPanel';

import type { LookTools } from '@/lib/hooks/battle/look';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

function fakeLook(patch: Partial<LookTools> = {}) {
    return {
        current: { floor: 1, wall: 'stone' },
        lights: [],
        brush: 'cell',
        floor: 1,
        stroke: { commit: vi.fn(), pending: new Map() },
        zoneFrom: null,
        setBrush: vi.fn(),
        pickFloor: vi.fn(),
        pickWall: vi.fn(),
        reset: vi.fn(),
        clickZone: vi.fn(),
        clickLight: vi.fn(),
        light: {
            params: { radius: 5, color: '#ffb347', intensity: 0.9, flicker: 0.7 },
            preset: null,
            selectPreset: vi.fn(),
            set: vi.fn(),
        },
        ...patch,
    } as LookTools;
}

function setup(look: LookTools, tool: 'paint' | 'light' = 'paint') {
    return render(
        <IntlWrapper>
            <LookPanel look={look} tool={tool} />
        </IntlWrapper>
    );
}

const swatch = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('button[aria-pressed="false"][title]')!;

describe('LookPanel', () => {
    it('свотчі без текстового підпису, але з title', () => {
        const { container } = setup(fakeLook());

        const swatches = [
            ...container.querySelectorAll('button[aria-pressed][title]'),
        ];

        expect(swatches.length).toBeGreaterThan(5);
        expect(swatches.every((b) => !b.textContent?.trim())).toBe(true);
    });

    it('клік по свотчу підлоги викликає pickFloor', () => {
        const look = fakeLook();

        const { container } = setup(look);

        fireEvent.click(swatch(container));

        expect(look.pickFloor).toHaveBeenCalledTimes(1);
        expect(look.pickWall).not.toHaveBeenCalled();
    });

    it('перемикач на «Стіни» і клік по свотчу викликає pickWall', () => {
        const look = fakeLook();

        const { getByRole, container } = setup(look);

        fireEvent.click(getByRole('radio', { name: 'Стіни' }));
        fireEvent.click(swatch(container));

        expect(look.pickWall).toHaveBeenCalledTimes(1);
        expect(look.pickFloor).not.toHaveBeenCalled();
    });

    it('пензель обирається сегментом, «Вся карта» серед варіантів', () => {
        const look = fakeLook();

        const { getByRole } = setup(look);

        fireEvent.click(getByRole('radio', { name: 'Вся карта' }));

        expect(look.setBrush).toHaveBeenCalledWith('all');
    });

    it('пресети світла лише в режимі «light», а текстур там немає', () => {
        const paint = setup(fakeLook());

        expect(paint.queryByRole('button', { name: 'Ліхтар' })).toBeNull();

        paint.unmount();

        const light = setup(fakeLook(), 'light');

        expect(light.getByRole('button', { name: 'Ліхтар' })).toBeTruthy();
        expect(
            light.container.querySelector('button[aria-pressed][title]')
        ).toBeNull();
    });

    it('пресет світла викликає selectPreset, натиснутий відповідно до look.light.preset', () => {
        const look = fakeLook();

        look.light.preset = 'lantern';

        const { getByRole } = setup(look, 'light');

        expect(
            getByRole('button', { name: 'Ліхтар' }).getAttribute('aria-pressed')
        ).toBe('true');

        fireEvent.click(getByRole('button', { name: 'Смолоскип' }));

        expect(look.light.selectPreset).toHaveBeenCalledWith('torch');
    });
});

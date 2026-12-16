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
        fillAll: vi.fn(),
        clickZone: vi.fn(),
        clickLight: vi.fn(),
        light: {
            params: {
                radius: 5,
                color: '#ffb347',
                intensity: 0.9,
                flicker: 0.7,
            },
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
    container.querySelector<HTMLElement>(
        'button[aria-pressed="false"][title]'
    )!;

describe('LookPanel', () => {
    it('has Floor, Walls and Lamps as the only top-level tabs', () => {
        const { getByRole } = setup(fakeLook());

        const tabs = getByRole('radiogroup', { name: 'Вигляд' });

        expect(
            [...tabs.querySelectorAll('[role="radio"]')].map(
                (r) => r.textContent
            )
        ).toEqual(['Підлога', 'Стіни', 'Лампи']);
    });

    it('floor tiles carry an accessible name and a visible label', () => {
        const { getByRole } = setup(fakeLook());

        const tile = getByRole('button', { name: 'Цегляна підлога · 1' });

        expect(tile.textContent).toContain('Цегляна підлога · 1');
    });

    it('search filters the floor palette', () => {
        const { getByRole, queryByRole } = setup(fakeLook());

        fireEvent.change(getByRole('searchbox'), {
            target: { value: 'Цегляна' },
        });

        expect(
            getByRole('button', { name: 'Цегляна підлога · 1' })
        ).toBeTruthy();
        expect(queryByRole('button', { name: 'Лава · 1' })).toBeNull();
    });

    it('has a single top-level radiogroup', () => {
        const { getByRole, queryAllByRole } = setup(fakeLook());

        expect(getByRole('radiogroup', { name: 'Вигляд' })).toBeTruthy();
        expect(queryAllByRole('radiogroup')).toHaveLength(2);

        fireEvent.click(getByRole('radio', { name: 'Стіни' }));

        expect(queryAllByRole('radiogroup')).toHaveLength(1);
    });

    it('the brush group has two options and a proper name', () => {
        const { getByRole } = setup(fakeLook());

        const group = getByRole('radiogroup', { name: 'Пензель' });

        expect(
            [...group.querySelectorAll('[role="radio"]')].map(
                (r) => r.textContent
            )
        ).toEqual(['Клітинка', 'Зона']);
    });

    it('fill-all calls fillAll and is disabled when there is nothing to change', () => {
        const look = fakeLook({ fillAll: vi.fn() });

        const { getByRole, unmount } = setup(look);

        const btn = getByRole('button', { name: 'Залити всю карту' });

        expect((btn as HTMLButtonElement).disabled).toBe(true);

        unmount();

        const other = fakeLook({ fillAll: vi.fn(), floor: 4 });

        const next = setup(other);

        fireEvent.click(next.getByRole('button', { name: 'Залити всю карту' }));

        expect(other.fillAll).toHaveBeenCalledTimes(1);
    });

    it('walls and lamps have no brush', () => {
        const { getByRole, queryByRole } = setup(fakeLook());

        fireEvent.click(getByRole('radio', { name: 'Стіни' }));

        expect(queryByRole('radiogroup', { name: 'Пензель' })).toBeNull();
        expect(queryByRole('button', { name: 'Залити всю карту' })).toBeNull();
    });

    it('клік по плитці підлоги викликає pickFloor', () => {
        const look = fakeLook();

        const { container } = setup(look);

        fireEvent.click(swatch(container));

        expect(look.pickFloor).toHaveBeenCalledTimes(1);
        expect(look.pickWall).not.toHaveBeenCalled();
    });

    it('перемикач на «Стіни» і клік по матеріалу викликає pickWall', () => {
        const look = fakeLook();

        const { getByRole } = setup(look);

        fireEvent.click(getByRole('radio', { name: 'Стіни' }));
        fireEvent.click(getByRole('button', { name: 'Дерево' }));

        expect(look.pickWall).toHaveBeenCalledTimes(1);
        expect(look.pickFloor).not.toHaveBeenCalled();
    });

    it('пензель обирається сегментом', () => {
        const look = fakeLook();

        const { getByRole } = setup(look);

        fireEvent.click(getByRole('radio', { name: 'Зона' }));

        expect(look.setBrush).toHaveBeenCalledWith('zone');
    });

    it('пресети світла лише в режимі «light», а текстур там немає', () => {
        const paint = setup(fakeLook());

        expect(paint.queryByRole('button', { name: 'Ліхтар' })).toBeNull();

        paint.unmount();

        const light = setup(fakeLook(), 'light');

        expect(light.getByRole('button', { name: 'Ліхтар' })).toBeTruthy();
        expect(light.queryByRole('searchbox')).toBeNull();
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

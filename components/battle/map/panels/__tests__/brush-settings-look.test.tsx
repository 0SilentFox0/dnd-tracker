// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BrushSettingsCard } from '../BrushSettingsCard';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

const lookTool = (tool: 'paint' | 'light' | 'none', active = true) => ({
    look: {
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
    },
    tool,
    setTool: vi.fn(),
    active,
    editing: null,
    slot: {},
});

const noop = () => {};

function mount(over: object = {}) {
    const scene = {
        map: { cols: 4, rows: 4, background: null, opacity: 0.3 },
        terrainTool: null,
        fogTool: null,
        backgroundTool: null,
        motionTool: null,
        modeTools: null,
        weatherTool: null,
        lightTool: null,
        lookTool: null,
        ...over,
    };

    return render(<BrushSettingsCard scene={scene as never} phone={false} />);
}

describe('BrushSettingsCard environment and look panels', () => {
    it('shows the floor palette for the paint tool, without its own tool chips', () => {
        mount({ lookTool: lookTool('paint') });

        expect(screen.getByRole('button', { name: 'Скинути' })).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Лампи' })).toBeNull();
    });

    it('shows the lamp presets for the lamps tool', () => {
        mount({ lookTool: lookTool('light') });

        expect(screen.getByRole('radio', { name: 'Лампи' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Смолоскип' })).toBeTruthy();
    });

    it('shows the weather picker only while the weather tool is active', () => {
        const choose = vi.fn();

        const weather = (active: boolean) => ({
            active,
            toggle: noop,
            close: noop,
            current: null,
            pending: false,
            choose,
        });

        mount({ weatherTool: weather(false) });
        expect(screen.queryByRole('button', { name: 'Дощ' })).toBeNull();
        cleanup();

        mount({ weatherTool: weather(true) });
        fireEvent.click(screen.getByRole('button', { name: 'Дощ' }));
        expect(choose).toHaveBeenCalledWith('rain');
    });

    it('shows the ambient light picker with the opacity slider while active', () => {
        mount({
            lightTool: {
                active: true,
                toggle: noop,
                close: noop,
                current: 'bright',
                gridOpacity: 0.3,
                pending: false,
                choose: vi.fn(),
                setGridOpacity: vi.fn(),
            },
        });

        expect(screen.getByRole('button', { name: 'Темрява' })).toBeTruthy();
        expect(screen.getByRole('slider')).toBeTruthy();
    });

    it('renders nothing while every tool is idle', () => {
        const view = mount({
            lookTool: lookTool('none', false),
        });

        expect(
            view.container.querySelector('[data-slot="brush-settings-card"]')
        ).toBeNull();
    });

    it('bounds the card above the hero cluster and scrolls its content (reset stays reachable)', () => {
        const { container } = mount({ lookTool: lookTool('paint') });

        const card = container.querySelector(
            '[data-slot="brush-settings-card"]'
        );

        const body = container.querySelector(
            '[data-slot="brush-settings-body"]'
        );

        expect(card?.className).toContain(
            'max-h-[max(8rem,calc(100%-4.5rem-14rem))]'
        );
        expect(body?.className).toContain('overflow-y-auto');
        expect(
            body?.contains(screen.getByRole('button', { name: 'Скинути' }))
        ).toBe(true);
    });
});

describe('BrushSettingsCard collapse', () => {
    const scene = (over: object) => ({
        map: { cols: 4, rows: 4, background: null, opacity: 0.3 },
        terrainTool: null,
        lookTool: null,
        ...over,
    });

    const card = (over: object) => <BrushSettingsCard scene={scene(over) as never} phone={false} />;

    const body = (view: ReturnType<typeof render>) => view.container.querySelector('[data-slot="brush-settings-body"]');

    it('a card collapsed for one tool opens again for the next one and on reopening', () => {
        const view = render(card({ lookTool: lookTool('paint') }));

        fireEvent.click(screen.getAllByRole('button', { expanded: true })[0]);
        expect(body(view)).toBeNull();

        view.rerender(card({ lookTool: lookTool('light') }));
        expect(body(view)).not.toBeNull();

        fireEvent.click(screen.getAllByRole('button', { expanded: true })[0]);
        view.rerender(card({}));
        view.rerender(card({ lookTool: lookTool('light') }));
        expect(body(view)).not.toBeNull();
    });
});

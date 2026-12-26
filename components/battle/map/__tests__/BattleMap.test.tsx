// @vitest-environment happy-dom
import { act, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { clickCell, hoverCell, pressCell, stubGridCtm } from './grid-pointer';

import { BattleMap } from '@/components/battle/map';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CombatStatus } from '@/lib/constants/battle';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { regionFillPath } from '@/lib/utils/battle/grid';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

enableRealIntl();

afterEach(() => {
    cleanup();
    avail = { width: 800, height: 600 };
});

let avail = { width: 800, height: 600 };

class RO {
    constructor(
        private cb: (
            entries: { contentRect: { width: number; height: number } }[]
        ) => void
    ) {}
    observe() {
        this.cb([{ contentRect: avail }]);
    }
    disconnect() {}
    unobserve() {}
}

vi.stubGlobal('ResizeObserver', RO);

const base = createMockParticipant();

function at(id: string, x: number, y: number): BattleParticipant {
    return {
        ...base,
        basicInfo: { ...base.basicInfo, id, name: id, avatar: undefined },
        battleData: { ...base.battleData, position: { x, y } },
    };
}

const square: BattleMapConfig = {
    cols: 4,
    rows: 3,
    background: null,
    opacity: 0.3,
};

const people = [at('h', 0, 0), at('e', 3, 2)];

describe('BattleMap', () => {
    it('renders the grid and tokens', () => {
        const { container } = render(
            <BattleMap map={square} participants={people} />
        );

        expect(
            container
                .querySelector('svg[data-fx-grid]')
                ?.getAttribute('data-cols')
        ).toBe('4');
        expect(container.querySelector('[data-grid-lines]')).not.toBeNull();
        expect(container.querySelectorAll('polygon')).toHaveLength(0);
        expect(
            container.querySelector('[data-fx-participant="h"]')
        ).not.toBeNull();
        expect(
            container.querySelector('[data-fx-participant="e"]')
        ).not.toBeNull();
    });

    it('the minimap hides from a player what the fog hides, not from the DM', () => {
        const cell = (i: number) => `${i % 60}:${Math.floor(i / 60)}`;

        const all = Array.from({ length: 3600 }, (_, i) => cell(i));

        const open = new Set(['0:0', '1:0']);

        const fogOf = (dmView: boolean, mode: 'off' | 'reveal' | 'vision') => {
            const { container, unmount } = render(
                <BattleMap
                    map={{ ...square, cols: 60, rows: 60, blocked: ['30:30'] }}
                    participants={people}
                    editing={{
                        dmView,
                        fog: {
                            mode,
                            revealed: [],
                            visible: open,
                            explored: open,
                            dmEditing: dmView,
                            active: false,
                            brush: 'brush',
                            onStroke: vi.fn(),
                        },
                    }}
                />
            );

            expect(container.querySelector('[data-map-minimap]')).not.toBeNull();

            const d = container
                .querySelector('[data-minimap-fog]')
                ?.getAttribute('d');

            unmount();

            return d;
        };

        const veil = regionFillPath(all.filter((key) => !open.has(key)), 'square');

        expect(fogOf(false, 'reveal')).toBe(veil);
        expect(fogOf(false, 'vision')).toBe(veil);
        expect(fogOf(false, 'off')).toBeUndefined();
        expect(fogOf(true, 'reveal')).toBeUndefined();
    });

    it('applies the DM move colour as --reach-stroke and leaves the theme otherwise', () => {
        const themed = render(<BattleMap map={square} participants={[]} />);

        const clip = (c: HTMLElement) =>
            c.querySelector('[data-fx-clip]') as HTMLElement;

        expect(
            clip(themed.container).style.getPropertyValue('--reach-stroke')
        ).toBe('');

        const coloured = render(
            <BattleMap
                map={{ ...square, moveColor: '#38d6e8' }}
                participants={[]}
            />
        );

        expect(
            clip(coloured.container).style.getPropertyValue('--reach-stroke')
        ).toBe('#38d6e8');
    });

    it('uses a fixed camera viewport for maps that grow beyond the tap size', () => {
        avail = { width: 375, height: 600 };

        const { container } = render(
            <BattleMap
                map={{ ...square, cols: 100, rows: 100 }}
                participants={[]}
            />
        );

        const clip = container.querySelector('[data-fx-clip]') as HTMLElement;

        const outer = clip.parentElement as HTMLElement;

        const layer = clip.querySelector('[data-map-content]') as HTMLElement;

        expect(outer.className).not.toContain('overflow-auto');
        expect(clip.style.width).toBe('375px');
        expect(layer.style.transform).toContain('scale(');
        expect(container.querySelector('[data-map-rotated]')).toBeNull();
    });

    it('maps camera screen coordinates back to the correct clicked cell', () => {
        avail = { width: 375, height: 600 };

        const onCellClick = vi.fn();

        const { container } = render(
            <BattleMap
                map={{ ...square, cols: 100, rows: 100 }}
                participants={[at('p1', 5, 5)]}
                view={{
                    currentId: 'p1',
                    camera: { follow: true, selfId: 'p1' },
                }}
                actions={{ onCellClick }}
            />
        );

        const svg = container.querySelector(
            'svg[data-fx-grid]'
        ) as SVGSVGElement;

        svg.getScreenCTM = () =>
            ({ a: 0.3, b: 0, c: 0, d: 0.3, e: 22.5, f: 135 }) as DOMMatrix;
        fireEvent.click(container.querySelector('[data-grid-hit]') as Element, {
            clientX: 187.5,
            clientY: 300,
        });
        expect(onCellClick).toHaveBeenCalledWith({ x: 5, y: 5 });
    });

    describe('a map whose cells are tiny before the camera', () => {
        const scaleOf = (el: Element | null): number =>
            el
                ? Number(/scale\(([\d.]+)\)/.exec((el as HTMLElement).style?.transform ?? '')?.[1] ?? 1) *
                  scaleOf(el.parentElement)
                : 1;

        const open = async () => {
            avail = { width: 390, height: 700 };

            const { container } = render(
                <BattleMap
                    phone
                    map={{ ...square, cols: 60, rows: 40 }}
                    participants={[at('p1', 30, 20)]}
                    view={{ currentId: 'p1', camera: { follow: true, selfId: 'p1' }, hud: new Map([['p1', { exact: true }]]) }}
                />
            );

            await act(async () => {
                await new Promise((done) => setTimeout(done, 50));
            });

            const content = container.querySelector('[data-map-content]') as HTMLElement;

            return { container, cell: (parseFloat(content.style.width) * scaleOf(content)) / 40 };
        };

        it('draws a token of one cell inside its cell', async () => {
            const { container, cell } = await open();

            expect(cell).toBeGreaterThan(40);

            const token = container.querySelector('[data-fx-participant="p1"][data-fx-anchor="map"]') as HTMLElement;

            const portrait = [...token.querySelectorAll<HTMLElement>('[style*="width"]')].map(
                (el) => parseFloat(el.style.width) * scaleOf(el)
            );

            expect(Math.max(...portrait)).toBeGreaterThan(cell * 0.5);
            expect(Math.max(...portrait)).toBeLessThanOrEqual(cell);
        });

        it('shows the HP line once the camera has come close', async () => {
            const { container } = await open();

            expect(container.querySelector('[data-map-hud="p1"] [data-map-hud-strip]')).not.toBeNull();
        });

        it.each([
            [60, 40],
            [100, 100],
        ])('%ix%i seen whole: the side and the turn still show on a token', (cols, rows) => {
            avail = { width: 1200, height: 800 };

            const { container } = render(
                <BattleMap
                    map={{ ...square, cols, rows }}
                    participants={[at('p1', 5, 5), at('p2', 9, 9)]}
                    view={{ currentId: 'p1', selectedId: 'p2', camera: { follow: false, selfId: null, isDM: true } }}
                />
            );

            const tokens = container.querySelector('[data-map-tokens]') as HTMLElement;

            expect(scaleOf(tokens)).toBeLessThan(0.75);

            const rim = Number(tokens.style.getPropertyValue('--token-rim')) * scaleOf(tokens);

            const portrait = container.querySelector('[data-fx-participant="p2"][data-fx-anchor="map"] .bg-hud-raised') as HTMLElement;

            expect(portrait.style.boxShadow).toContain('calc(2px * var(--token-rim, 1))');
            expect(2 * rim).toBeGreaterThanOrEqual(1.5);
            expect(2 * rim).toBeLessThan(2.5);
        });

        it('keeps the lines of the grid at their own width', async () => {
            const { container } = await open();

            expect(scaleOf(container.querySelector('svg[data-fx-grid]'))).toBeCloseTo(1, 1);
        });
    });

    describe('a map that covers the screen and is cropped', () => {
        const long: BattleMapConfig = { ...square, cols: 60, rows: 20 };

        const row = [at('left', 1, 10), at('middle', 30, 10), at('right', 58, 10)];

        const setup = (follow: boolean) => {
            vi.useFakeTimers();
            avail = { width: 1200, height: 900 };

            const map = (currentId: string, on = follow) => (
                <BattleMap map={long} participants={row} view={{ currentId, camera: { follow: on, selfId: null, isDM: true } }} />
            );

            const { container, rerender } = render(map('middle'));

            act(() => vi.advanceTimersByTime(1000));

            return {
                turn(currentId: string, on?: boolean) {
                    rerender(map(currentId, on));
                    act(() => vi.advanceTimersByTime(1000));
                },
                shift: () => (container.querySelector('[data-map-content]') as HTMLElement).style.transform,
            };
        };

        afterEach(() => vi.useRealTimers());

        it('follows the turn to a token out of sight', () => {
            const { turn, shift } = setup(true);

            const start = shift();

            turn('right');

            const right = shift();

            expect(right).not.toBe(start);
            turn('left');
            expect(shift()).not.toBe(right);
        });

        it('stays where it is without the setting, and goes to the token when it is switched on', () => {
            const { turn, shift } = setup(false);

            const start = shift();

            turn('right');
            expect(shift()).toBe(start);
            turn('right', true);
            expect(shift()).not.toBe(start);
        });
    });

    it('draws blocked cells dark, without stroke, and ignores clicks on them', () => {
        const onCellClick = vi.fn();

        const { container } = render(
            <BattleMap
                map={{ ...square, blocked: ['1:1'] }}
                participants={people}
                actions={{ onCellClick }}
            />
        );

        expect(container.querySelector('[data-blocked]')).toBeNull();
        expect(container.querySelector('mask path')?.getAttribute('d')).toBe(
            'M100 100h100v100h-100z'
        );

        clickCell(container, { x: 1, y: 1 });
        expect(onCellClick).not.toHaveBeenCalled();

        clickCell(container, { x: 2, y: 1 });
        expect(onCellClick).toHaveBeenCalledTimes(1);
    });

    it('hovering a blocked cell reports null, an open cell reports the cell', () => {
        const onCellHover = vi.fn();

        const { container } = render(
            <BattleMap
                map={{ ...square, blocked: ['1:1'] }}
                participants={people}
                actions={{ onCellHover }}
            />
        );

        hoverCell(container, { x: 2, y: 1 });
        expect(onCellHover).toHaveBeenLastCalledWith({ x: 2, y: 1 });

        hoverCell(container, { x: 1, y: 1 });
        expect(onCellHover).toHaveBeenLastCalledWith(null);
    });

    it('a touch pointerdown reports the hovered cell', () => {
        const onCellHover = vi.fn();

        const { container } = render(
            <BattleMap
                map={square}
                participants={people}
                actions={{ onCellHover }}
            />
        );

        pressCell(container, { x: 2, y: 1 }, 'touch');
        expect(onCellHover).toHaveBeenLastCalledWith({ x: 2, y: 1 });
    });

    it('clickableBlocked lets a blocked cell be clicked', () => {
        const onCellClick = vi.fn();

        const { container } = render(
            <BattleMap
                map={{ ...square, blocked: ['1:1'] }}
                participants={people}
                actions={{ onCellClick }}
                editing={{ clickableBlocked: true }}
            />
        );

        clickCell(container, { x: 1, y: 1 });
        expect(onCellClick).toHaveBeenCalledWith({ x: 1, y: 1 });
    });

    it('view.range draws a thin green boundary and dims out-of-range tokens', () => {
        const { container } = render(
            <BattleMap
                map={square}
                participants={people}
                view={{
                    currentId: 'e',
                    rangeCasterId: 'h',
                    range: { x: 0, y: 0, cols: 2, rows: 2 },
                }}
            />
        );

        const line = container.querySelectorAll('[data-range-outline]');

        expect(line).toHaveLength(1);
        expect(line[0].getAttribute('d')).toBe('M0 0h200v200h-200z');
        expect(line[0].getAttribute('fill')).toBe('none');
        expect(container.querySelector('[data-out-of-range]')).toBeNull();

        const dimmed = [...container.querySelectorAll('[data-dimmed]')];

        expect(dimmed).toHaveLength(1);
        expect(
            dimmed[0].querySelector('[data-fx-participant="e"]')
        ).not.toBeNull();
    });

    it('tokens are not dimmed without a range', () => {
        const { container } = render(
            <BattleMap map={square} participants={people} view={{}} />
        );

        expect(container.querySelector('[data-dimmed]')).toBeNull();
    });

    it('a 100-cell move zone is one outline and no fill', () => {
        const marks = new Map<string, number>();

        for (let x = 0; x < 10; x++)
            for (let y = 0; y < 10; y++) marks.set(`${x}:${y}`, 1);

        const { container } = render(
            <BattleMap
                map={{ ...square, cols: 10, rows: 10 }}
                participants={[]}
                view={{ marks }}
            />
        );

        expect(
            container.querySelectorAll('[data-fx-zone="move"]')
        ).toHaveLength(1);
        expect(container.querySelector('[data-zone-fill]')).toBeNull();
    });

    it('grid element count does not depend on the map area', () => {
        const count = (cols: number, rows: number) => {
            const { container, unmount } = render(
                <BattleMap map={{ ...square, cols, rows }} participants={[]} />
            );

            const n = container.querySelectorAll(
                'svg[data-fx-grid] path, svg[data-fx-grid] polygon'
            ).length;

            unmount();

            return n;
        };

        expect(count(60, 60)).toBe(count(8, 8));
    });

    it('exposes FX hooks: anchor, grid, clip', () => {
        const { container } = render(
            <BattleMap map={square} participants={people} />
        );

        expect(
            container
                .querySelector('[data-fx-participant="h"]')
                ?.getAttribute('data-fx-anchor')
        ).toBe('map');
        expect(container.querySelector('svg[data-fx-grid]')).not.toBeNull();
        expect(container.querySelectorAll('[data-fx-clip]')).toHaveLength(1);
    });

    it('desktop always covers the container, even with a tall map', () => {
        avail = { width: 1000, height: 1000 };

        const { container } = render(
            <BattleMap
                map={{ ...square, cols: 10, rows: 15 }}
                participants={[]}
            />
        );

        const clip = container.querySelector('[data-fx-clip]') as HTMLElement;

        // 16px inner pad per side: the grid covers 968px, the clip keeps the full width
        expect(parseFloat(clip.style.width)).toBeCloseTo(1000);
        expect(parseFloat(clip.style.height)).toBeCloseTo(968 * 1.5);
    });

    it('дрібні клітинки — вмикається камера без нативного прокручування', () => {
        avail = { width: 1000, height: 1000 };

        const { container } = render(
            <BattleMap
                map={{ ...square, cols: 40, rows: 100 }}
                participants={[]}
            />
        );

        const clip = container.querySelector('[data-fx-clip]') as HTMLElement;

        const outer = clip.parentElement as HTMLElement;

        expect(parseFloat(clip.style.width)).toBe(1000);
        expect(parseFloat(clip.style.height)).toBe(1000);
        expect(outer.className).not.toContain('overflow-auto');
        expect(outer.className).toContain('items-center');
        expect(outer.className).toContain('justify-center');
    });

    describe('hud footprint', () => {
        const pct = (v: string) => parseFloat(v);

        function rectOf(el: HTMLElement) {
            return {
                left: pct(el.style.left),
                top: pct(el.style.top),
                right: pct(el.style.left) + pct(el.style.width),
                bottom: pct(el.style.top) + pct(el.style.height),
            };
        }

        function footprintRect(x: number, y: number, size: number) {
            return {
                left: (x / square.cols) * 100,
                top: (y / square.rows) * 100,
                right: ((x + size) / square.cols) * 100,
                bottom: ((y + size) / square.rows) * 100,
            };
        }

        it.each([
            ['size 1', 3, 2, 1, '10%', 70],
            ['size 2', 0, 0, 2, '2%', 80],
        ])(
            '%s: token, HUD and portrait stay inside the footprint',
            (_, x, y, size, lift, share) => {
                const unit = {
                    ...at('u', x, y),
                    combatStats: { ...base.combatStats, gridSize: size },
                };

                const { container } = render(
                    <TooltipProvider>
                        <BattleMap map={square} participants={[unit]} />
                    </TooltipProvider>
                );

                const fp = footprintRect(x, y, size);

                const hud = container.querySelector<HTMLElement>(
                    '[data-map-hud="u"]'
                ) as HTMLElement;

                const r = rectOf(hud);

                expect(r.left).toBeGreaterThanOrEqual(fp.left);
                expect(r.top).toBeGreaterThanOrEqual(fp.top);
                expect(r.right).toBeLessThanOrEqual(fp.right + 1e-6);
                expect(r.bottom).toBeLessThanOrEqual(fp.bottom + 1e-6);

                const strip = hud.querySelector<HTMLElement>(
                    '[data-map-hud-strip]'
                ) as HTMLElement;

                expect(strip.style.bottom).toBe(lift);
                expect(strip.className).toContain('w-[70%]');
                expect(strip.className).not.toContain('top-');

                const portrait = container.querySelector<HTMLElement>(
                    '[data-fx-participant="u"]'
                ) as HTMLElement;

                expect(pct(portrait.style.width)).toBeCloseTo(share);
                expect(portrait.style.top).toBe('8%');
            }
        );

        it('HUD shows no name by default and the name+value on token hover', () => {
            const { container } = render(
                <BattleMap
                    map={square}
                    participants={[at('small', 3, 0)]}
                    view={{ hud: new Map([['small', { exact: true }]]) }}
                />
            );

            const hud = container.querySelector(
                '[data-map-hud="small"]'
            ) as HTMLElement;

            expect(hud.textContent).toBe('');

            fireEvent.pointerEnter(
                container.querySelector(
                    '[data-fx-participant="small"]'
                ) as HTMLElement
            );

            expect(hud.textContent).toContain('small');
            expect(hud.textContent).toMatch(/\d+\/\d+/);
        });

        it('tiny fit-all cells hide the HUD until the camera zooms in', () => {
            avail = { width: 80, height: 60 };

            const { container } = render(
                <BattleMap
                    map={square}
                    participants={[at('h', 0, 0)]}
                    view={{ hud: new Map([['h', { exact: true }]]) }}
                />
            );

            expect(container.querySelector('[data-map-hud="h"]')).toBeNull();
        });
    });

    describe('повернення (удар і повернення)', () => {
        it('кнопка лише в учасника з returnId і викликає onReturn', () => {
            const onReturn = vi.fn();

            const { container } = render(
                <TooltipProvider>
                    <BattleMap
                        map={square}
                        participants={[at('h', 1, 1), at('g', 2, 2)]}
                        view={{ returnId: 'h' }}
                        actions={{ onReturn }}
                    />
                </TooltipProvider>
            );

            const buttons = container.querySelectorAll('[data-map-return]');

            expect(buttons).toHaveLength(1);
            expect(
                container.querySelector('[data-map-hud="h"] [data-map-return]')
                    ?.textContent
            ).toBe('Повернутися');

            fireEvent.click(buttons[0]);

            expect(onReturn).toHaveBeenCalledTimes(1);
        });
    });

    describe('hud', () => {
        const effect = {
            id: 'e1',
            name: 'Благословення',
            type: 'buff',
            duration: 2,
            permanent: false,
            appliedAt: { round: 1, timestamp: new Date(0) },
            effects: [],
        } as unknown as ActiveEffect;

        const renderHud = (hud: Map<string, { exact: boolean }> | undefined) =>
            render(
                <TooltipProvider>
                    <BattleMap
                        map={square}
                        participants={[at('h', 1, 1)]}
                        view={{ hud }}
                    />
                </TooltipProvider>
            );

        it('exact: HP numbers only on hover (size 1)', () => {
            const { container } = renderHud(new Map([['h', { exact: true }]]));

            const max = base.combatStats.maxHp;

            const text = `${base.combatStats.currentHp}/${max}`;

            expect(container.textContent).not.toContain(text);

            fireEvent.pointerEnter(
                container.querySelector(
                    '[data-fx-participant="h"]'
                ) as HTMLElement
            );

            expect(container.textContent).toContain(text);
        });

        it('missing hud entry hides exact HP', () => {
            const { container } = renderHud(undefined);

            expect(container.textContent).not.toMatch(/\d+\/\d+/);
        });

        it('not exact: no HP numbers', () => {
            const { container } = renderHud(new Map([['h', { exact: false }]]));

            expect(container.textContent).not.toMatch(/\d+\/\d+/);
        });

        it('never renders effect icons, even when the participant has effects', () => {
            const withEffect = {
                ...at('h', 1, 1),
                battleData: {
                    ...base.battleData,
                    position: { x: 1, y: 1 },
                    activeEffects: [effect],
                },
            };

            const { queryByLabelText } = render(
                <TooltipProvider>
                    <BattleMap map={square} participants={[withEffect]} />
                </TooltipProvider>
            );

            expect(queryByLabelText('Благословення')).toBeNull();
        });
    });

    it('cell click reports the point', () => {
        const onCellClick = vi.fn();

        const { container } = render(
            <BattleMap
                map={square}
                participants={people}
                actions={{ onCellClick }}
            />
        );

        clickCell(container, { x: 1, y: 1 });
        expect(onCellClick).toHaveBeenCalledWith({ x: 1, y: 1 });
    });

    it('token click does not click the cell', () => {
        const onCellClick = vi.fn();

        const onTokenClick = vi.fn();

        const { container } = render(
            <BattleMap
                map={square}
                participants={people}
                actions={{ onCellClick, onTokenClick }}
            />
        );

        fireEvent.click(
            container.querySelector('[data-fx-participant="h"]') as Element
        );
        expect(onTokenClick).toHaveBeenCalledWith('h');
        expect(onCellClick).not.toHaveBeenCalled();
    });

    it('наведення на портрет повідомляє клітинку токена, вихід — null', () => {
        const onCellHover = vi.fn();

        const { container } = render(
            <BattleMap
                map={square}
                participants={people}
                actions={{ onCellHover }}
            />
        );

        const token = container.querySelector(
            '[data-fx-participant="e"]'
        ) as Element;

        fireEvent.pointerEnter(token);
        expect(onCellHover).toHaveBeenLastCalledWith({ x: 3, y: 2 });

        fireEvent.pointerLeave(token);
        expect(onCellHover).toHaveBeenLastCalledWith(null);
    });

    it('підказка атаки: курсор-зброя за типом, лінія лише для дальньої', () => {
        const clipOf = (c: HTMLElement) =>
            c.querySelector('[data-fx-clip]') as HTMLElement;

        const ranged = render(
            <BattleMap
                map={square}
                participants={people}
                view={{
                    trajectory: {
                        fromId: 'h',
                        targetId: 'e',
                        to: { x: 3, y: 2 },
                        kind: 'ranged',
                    },
                }}
            />
        );

        expect(
            ranged.container.querySelector(
                'line[data-map-attack-hint="ranged"]'
            )
        ).not.toBeNull();
        expect(clipOf(ranged.container).dataset.attackCursor).toBe('ranged');
        expect(
            clipOf(ranged.container).style.getPropertyValue('--attack-cursor')
        ).toContain('data:image/svg+xml');
        cleanup();

        const melee = render(
            <BattleMap
                map={square}
                participants={people}
                view={{
                    trajectory: {
                        fromId: 'h',
                        targetId: 'e',
                        to: { x: 3, y: 2 },
                        kind: 'melee',
                    },
                }}
            />
        );

        expect(clipOf(melee.container).dataset.attackCursor).toBe('melee');
        expect(
            melee.container.querySelector('line[data-map-attack-hint="ranged"]')
        ).toBeNull();
        cleanup();

        const idle = render(<BattleMap map={square} participants={people} />);

        expect(clipOf(idle.container).dataset.attackCursor).toBeUndefined();
    });

    it('target cells get no red fill (the enemy token frame is enough)', () => {
        const { container } = render(
            <BattleMap
                map={square}
                participants={people}
                view={{ marks: new Map([['0:0', 'target']]) }}
            />
        );

        expect(
            container
                .querySelector('polygon[data-mark-cell="0:0"]')
                ?.getAttribute('fill')
        ).toBe('transparent');
    });

    it('move zone: one thin cased outline over move and move-danger cells, no fill', () => {
        const marks = new Map<string, 'move-danger' | number>([
            ['1:0', 2],
            ['2:0', 'move-danger'],
        ]);

        const { container } = render(
            <BattleMap
                map={square}
                participants={people}
                view={{ currentId: 'h', marks }}
            />
        );

        expect(container.querySelectorAll('text')).toHaveLength(0);

        const ok = container.querySelectorAll('[data-fx-zone]');

        expect(ok).toHaveLength(1);
        expect(ok[0].getAttribute('class')).toContain(
            'battle-map-reach-outline'
        );
        expect(ok[0].getAttribute('stroke-dasharray')).toBeNull();
        expect(ok[0].getAttribute('vector-effect')).toBe('non-scaling-stroke');
        expect(Number(ok[0].getAttribute('stroke-width'))).toBeLessThanOrEqual(
            2
        );
        expect(ok[0].getAttribute('d')).toBe(
            'M100 0h200M100 100h200M100 0v100M300 0v100'
        );
        expect(container.querySelector('[data-zone-fill]')).toBeNull();
        expect(container.innerHTML).not.toContain('threat');
    });

    it('renders wall, barrier and hazard terrain under the grid', () => {
        const map: BattleMapConfig = {
            ...square,
            terrain: {
                '1:1': { kind: 'wall' },
                '2:1': { kind: 'barrier', untilRound: 3 },
                '3:1': { kind: 'hazard', label: 'Вогняна стіна' },
            },
        };

        const { container } = render(
            <BattleMap map={map} participants={people} />
        );

        const wall = container.querySelector(
            '[data-terrain="wall"] path'
        ) as Element;

        const barrier = container.querySelector(
            '[data-terrain="barrier"]'
        ) as Element;

        const hazard = container.querySelector(
            '[data-terrain="hazard"] path'
        ) as Element;

        const hazardStroke = container.querySelector(
            '[data-terrain="hazard"] path[stroke]'
        ) as Element;

        const titleAt = (x: number, y: number) => {
            hoverCell(container, { x, y });

            return container.querySelector('[data-grid-hover] title')
                ?.textContent;
        };

        expect(wall.getAttribute('fill')).toBe('rgba(56,42,30,.18)');
        expect(barrier.querySelectorAll('path')[0].getAttribute('fill')).toBe(
            'rgba(0,0,0,.45)'
        );
        expect(
            barrier.querySelectorAll('path')[1].getAttribute('fill')
        ).toContain('url(#');
        expect(hazard.getAttribute('fill')).toBe(
            'url(#battle-map-hazard-fire)'
        );
        expect(hazardStroke.getAttribute('stroke')).toBe('#ff9a2a');
        expect(titleAt(2, 1)).toBe('Барʼєр до кінця раунду 3');
        expect(titleAt(3, 1)).toBe('Вогняна стіна');
        expect(titleAt(0, 1)).toBeUndefined();
        expect(
            container.querySelector('mask path')?.getAttribute('d')
        ).toContain('M100 100');
    });

    it("тимчасова небезпека: вогняна заливка, жар, полум'я й «ще N раундів»; червона зона руху — ні", () => {
        const map: BattleMapConfig = {
            ...square,
            terrain: {
                '1:1': {
                    kind: 'hazard',
                    label: 'Вогняна стіна',
                    untilRound: 4,
                    damage: { amount: 5, type: 'fire' },
                },
                '3:2': { kind: 'hazard', label: 'Лава' },
            },
        };

        const marks = new Map([['2:0', 'move-danger' as const]]);

        const { container } = render(
            <BattleMap map={map} participants={[]} view={{ marks, round: 3 }} />
        );

        const timed = container.querySelectorAll('[data-hazard-timed]');

        expect(timed).toHaveLength(1);
        expect(timed[0].getAttribute('fill')).toBe(
            'url(#battle-map-hazard-fire)'
        );
        expect(
            container.querySelector('[data-hazard-flame="1:1"]')
        ).not.toBeNull();
        expect(
            container.querySelector('.battle-map-ember')?.children
        ).toHaveLength(2);

        const titleAt = (x: number, y: number) => {
            hoverCell(container, { x, y });

            return container.querySelector('[data-grid-hover] title')
                ?.textContent;
        };

        expect(titleAt(1, 1)).toBe('Вогняна стіна · ще 2 раунди');
        expect(titleAt(3, 2)).toBe('Лава');
        expect(titleAt(2, 0)).toBeUndefined();
        expect(container.querySelector('[data-hazard-flame="2:0"]')).toBeNull();
    });

    it('a drag does not produce a click', () => {
        const onCellClick = vi.fn();

        const onTokenClick = vi.fn();

        const { container } = render(
            <BattleMap
                map={square}
                participants={people}
                actions={{ onCellClick, onTokenClick }}
            />
        );

        const root = container.querySelector('[data-fx-clip]') as Element;

        fireEvent.pointerDown(root, { pointerId: 1, clientX: 10, clientY: 10 });
        fireEvent.pointerMove(root, { pointerId: 1, clientX: 30, clientY: 10 });
        fireEvent.pointerUp(root, { pointerId: 1, clientX: 30, clientY: 10 });
        clickCell(container, { x: 1, y: 1 });
        expect(onCellClick).not.toHaveBeenCalled();

        fireEvent.pointerDown(root, { pointerId: 1, clientX: 10, clientY: 10 });
        fireEvent.pointerUp(root, { pointerId: 1, clientX: 10, clientY: 10 });
        clickCell(container, { x: 1, y: 1 });
        expect(onCellClick).toHaveBeenCalledTimes(1);
    });

    it('wheel is non-passive and prevented', () => {
        const { container } = render(
            <BattleMap map={square} participants={people} />
        );

        const notPrevented = fireEvent.wheel(
            container.querySelector('[data-fx-clip]') as Element,
            { deltaY: -100 }
        );

        expect(notPrevented).toBe(false);
    });

    it('showBlocked tints blocked cells without a stroke; default stays transparent', () => {
        const m = { ...square, blocked: ['1:1'] };

        const shown = render(
            <BattleMap
                map={m}
                participants={[]}
                editing={{ showBlocked: true }}
            />
        );

        const cellEl = shown.container.querySelector(
            '[data-blocked]'
        ) as Element;

        expect(cellEl.getAttribute('d')).toBe('M100 100h100v100h-100z');
        expect(cellEl.getAttribute('fill')).not.toBe('transparent');
        cleanup();

        const hidden = render(<BattleMap map={m} participants={[]} />);

        expect(hidden.container.querySelector('[data-blocked]')).toBeNull();
    });

    it("the mover's own token lets clicks through to its footprint cells while move marks show", () => {
        const big = {
            ...at('g', 0, 0),
            combatStats: { ...base.combatStats, gridSize: 2 },
        };

        const moving = render(
            <BattleMap
                map={square}
                participants={[big]}
                view={{ currentId: 'g', marks: new Map([['1:0', 1]]) }}
            />
        );

        expect(
            moving.container.querySelector('[data-fx-participant="g"]')
                ?.className
        ).toContain('pointer-events-none');
        cleanup();

        const idle = render(
            <BattleMap
                map={square}
                participants={[big]}
                view={{ currentId: 'g' }}
            />
        );

        expect(
            idle.container.querySelector('[data-fx-participant="g"]')?.className
        ).toContain('pointer-events-auto');
    });
});

describe('BattleMap — поворот у портреті', () => {
    const wide: BattleMapConfig = { ...square, cols: 8, rows: 4 };

    const clip = (c: HTMLElement) =>
        c.querySelector('[data-fx-clip]') as HTMLElement;

    it('phone: широка карта у вузькому контейнері лягає вертикально, токени стоять рівно', () => {
        avail = { width: 300, height: 600 };

        const { container } = render(
            <BattleMap map={wide} participants={people} phone />
        );

        expect(clip(container).style.width).toBe('300px');
        expect(clip(container).style.height).toBe('600px');

        const layer = container.querySelector(
            '[data-map-rotated]'
        ) as HTMLElement;

        expect(layer.style.width).toBe('600px');
        expect(layer.style.height).toBe('300px');
        expect(layer.style.transform).toBe('translateX(300px) rotate(90deg)');
        expect(
            container.querySelector('[data-map-tokens]')?.className
        ).toContain('*:-rotate-90');
        expect(layer.querySelector('[data-fx-participant="h"]')).not.toBeNull();
    });

    it("phone: полум'я небезпеки на повернутій карті стоїть прямо, на десктопі — без повороту", () => {
        avail = { width: 300, height: 600 };

        const map: BattleMapConfig = {
            ...wide,
            terrain: { '1:1': { kind: 'hazard', untilRound: 2 } },
        };

        const phone = render(
            <BattleMap map={map} participants={[]} view={{ round: 2 }} phone />
        );

        hoverCell(phone.container, { x: 1, y: 1 });
        expect(
            phone.container.querySelector('[data-grid-hover] title')
                ?.textContent
        ).toBe('Небезпечна зона · ще 1 раунд');
        expect(
            phone.container
                .querySelector('[data-hazard-flame="1:1"]')
                ?.getAttribute('transform')
        ).toBe('rotate(-90 150 150)');
        phone.unmount();

        const desktop = render(<BattleMap map={map} participants={[]} />);

        expect(
            desktop.container
                .querySelector('[data-hazard-flame="1:1"]')
                ?.getAttribute('transform')
        ).toBeNull();
        hoverCell(desktop.container, { x: 1, y: 1 });
        expect(
            desktop.container.querySelector('[data-grid-hover] title')
                ?.textContent
        ).toBe('Небезпечна зона · до кінця раунду 2');
    });

    it('без phone (десктоп) карта не повертається', () => {
        avail = { width: 300, height: 600 };

        const { container } = render(
            <BattleMap map={wide} participants={people} />
        );

        expect(container.querySelector('[data-map-rotated]')).toBeNull();
        expect(clip(container).style.height).toBe('600px');
    });

    it('phone: рамка — лише ігрові клітинки, карта зсунута на поля', () => {
        avail = { width: 600, height: (3 * 600) / 7 };

        const blocked = [
            '0:0',
            '1:0',
            '2:0',
            '3:0',
            '4:0',
            '5:0',
            '6:0',
            '7:0',
            '0:1',
            '0:2',
            '0:3',
        ];

        const { container } = render(
            <BattleMap map={{ ...wide, blocked }} participants={people} phone />
        );

        expect(clip(container).style.width).toBe('600px');
        expect(parseFloat(clip(container).style.height)).toBeCloseTo(
            (3 * 600) / 7,
            3
        );

        const cropped = container.querySelector('[data-map-backing]')
            ?.parentElement as HTMLElement;

        expect(parseFloat(cropped.style.left)).toBeCloseTo(-600 / 7, 3);
        expect(parseFloat(cropped.style.top)).toBeCloseTo(-600 / 7, 3);
        expect(parseFloat(cropped.style.width)).toBeCloseTo((8 * 600) / 7, 3);
    });
});

describe('BattleMap — телефон: прокрутка, дотик, колесо', () => {
    const tall: BattleMapConfig = { ...square, cols: 4, rows: 20 };

    const clip = (c: HTMLElement) =>
        c.querySelector('[data-fx-clip]') as HTMLElement;

    const outer = (c: HTMLElement) => clip(c).parentElement as HTMLElement;

    it('карта вміщується — touch-none, обгортка з резервом під смугу прокрутки', () => {
        avail = { width: 400, height: 600 };

        const { container } = render(
            <BattleMap map={square} participants={people} phone />
        );

        expect(clip(container).className).toContain('touch-none');
        expect(clip(container).className).not.toContain('touch-pan-y');
        expect(outer(container).className).toContain('overflow-auto');
        expect(outer(container).className).toContain(
            '[scrollbar-gutter:stable]'
        );
    });

    it('phone shows the whole map: no native scroll, touch-none', () => {
        avail = { width: 300, height: 300 };

        const { container } = render(
            <BattleMap map={tall} participants={people} phone />
        );

        expect(clip(container).className).toContain('touch-none');
        expect(clip(container).className).not.toContain('touch-pan');
    });

    it('phone: the wheel zooms the whole-map view', () => {
        avail = { width: 300, height: 300 };

        const { container } = render(
            <BattleMap map={tall} participants={people} phone />
        );

        expect(fireEvent.wheel(clip(container), { deltaY: 100 })).toBe(false);
    });

    it('фон просить зображення реальної ширини, а не 100vw', () => {
        avail = { width: 300, height: 300 };

        const { container } = render(
            <BattleMap map={tall} participants={people} phone />
        );

        expect(container.querySelector('img')?.getAttribute('sizes')).toBe(
            '60px'
        );
    });

    it('невернутий телефон — токени без контр-повороту', () => {
        avail = { width: 600, height: 400 };

        const { container } = render(
            <BattleMap map={square} participants={people} phone />
        );

        expect(container.querySelector('[data-map-rotated]')).toBeNull();
        expect(
            container.querySelector('[data-map-tokens]')?.className
        ).not.toContain('-rotate-90');
    });

    it('десктоп: висока карта в широкому контейнері повертається, щоб заповнити його', () => {
        avail = { width: 1000, height: 500 };

        const { container } = render(
            <BattleMap
                map={{ ...square, cols: 10, rows: 15 }}
                participants={[]}
            />
        );

        expect(container.querySelector('[data-map-rotated]')).not.toBeNull();
    });

    it('десктоп у портретному контейнері не повертає й не обрізає поля', () => {
        avail = { width: 300, height: 600 };

        const blocked = ['0:0', '1:0', '2:0', '3:0', '0:1', '0:2'];

        const { container } = render(
            <BattleMap map={{ ...square, blocked }} participants={people} />
        );

        expect(container.querySelector('[data-map-rotated]')).toBeNull();
        expect(
            container.querySelector('[data-map-tokens]')?.className
        ).not.toContain('-rotate-90');

        const cropped = container.querySelector('[data-map-backing]')
            ?.parentElement as HTMLElement;

        expect(parseFloat(cropped.style.left)).toBe(0);
        expect(parseFloat(cropped.style.top)).toBe(0);
        expect(parseFloat(cropped.style.width)).toBeCloseTo(
            parseFloat(clip(container).style.width) - 32,
            3
        );
        expect(outer(container).className).not.toContain('overflow-auto');
    });
});

describe('BattleMap — terrain stroke', () => {
    function setup(props: Partial<Parameters<typeof BattleMap>[0]> = {}) {
        const onStroke = vi.fn();

        const utils = render(
            <BattleMap
                map={square}
                participants={people}
                actions={{ onStroke }}
                editing={{ strokeTool: true }}
                {...props}
            />
        );

        stubGridCtm(utils.container);

        const cell = () =>
            utils.container.querySelector('[data-grid-hit]') as Element;

        const down = (
            _key: string,
            x: number,
            y: number,
            init: Record<string, unknown> = {}
        ) =>
            fireEvent.pointerDown(cell(), {
                pointerId: 1,
                isPrimary: true,
                button: 0,
                clientX: x,
                clientY: y,
                ...init,
            });

        const move = (x: number, y: number) =>
            fireEvent.pointerMove(window, {
                pointerId: 1,
                clientX: x,
                clientY: y,
            });

        const up = () => fireEvent.pointerUp(window, { pointerId: 1 });

        const committed = () =>
            (onStroke.mock.calls.at(-1)?.[0] as { x: number; y: number }[]).map(
                (p) => `${p.x}:${p.y}`
            );

        return { ...utils, onStroke, down, move, up, committed };
    }

    it('клацання — одна клітинка; тремтіння до 4 px через межу не додає сусіда', () => {
        const { down, move, up, committed, onStroke } = setup();

        down('0:0', 98, 50);
        move(101, 51);
        up();

        expect(onStroke).toHaveBeenCalledTimes(1);
        expect(committed()).toEqual(['0:0']);
    });

    it('швидкий протяг заповнює клітинки на лінії між вибірками', () => {
        const { down, move, up, committed, container } = setup();

        down('0:0', 50, 50);
        move(350, 250);

        expect(container.querySelectorAll('[data-stroke]')).toHaveLength(4);

        up();

        expect(committed()).toEqual(['0:0', '1:1', '2:1', '3:2']);
    });

    it('права кнопка й непервинний вказівник штрих не починають', () => {
        const { down, up, onStroke } = setup();

        down('1:1', 150, 150, { button: 2 });
        up();
        down('1:1', 150, 150, { isPrimary: false });
        up();

        expect(onStroke).not.toHaveBeenCalled();
    });

    it('другий палець скасовує штрих (щипок)', () => {
        const { down, move, up, onStroke, container } = setup();

        down('0:0', 50, 50);
        move(250, 50);
        fireEvent.pointerDown(window, {
            pointerId: 2,
            isPrimary: false,
            clientX: 300,
            clientY: 200,
        });

        expect(container.querySelectorAll('[data-stroke]')).toHaveLength(0);

        up();

        expect(onStroke).not.toHaveBeenCalled();
    });

    it('вимкнення інструмента посеред штриха прибирає превʼю', () => {
        const { down, move, rerender, container, onStroke } = setup();

        down('0:0', 50, 50);
        move(250, 50);
        rerender(
            <BattleMap
                map={square}
                participants={people}
                actions={{ onStroke }}
            />
        );
        rerender(
            <BattleMap
                map={square}
                participants={people}
                actions={{ onStroke }}
                editing={{ strokeTool: true }}
            />
        );

        expect(container.querySelectorAll('[data-stroke]')).toHaveLength(0);
    });

    it('токени притушені лише в режимі інструмента; надіслані клітинки видно до відповіді', () => {
        const { container } = setup({
            view: { pendingStroke: new Set(['2:2']) },
        });

        expect(
            (container.querySelector('[data-map-tokens]') as HTMLElement).style
                .opacity
        ).toBe('0.35');
        expect(
            container.querySelector('[data-stroke-pending="2:2"]')
        ).not.toBeNull();
        cleanup();

        const idle = render(
            <BattleMap
                map={square}
                participants={people}
                view={{ pendingStroke: new Set(['2:2']) }}
            />
        );

        expect(
            (idle.container.querySelector('[data-map-tokens]') as HTMLElement)
                .style.opacity
        ).toBe('');
        expect(
            idle.container.querySelector('[data-stroke-pending]')
        ).toBeNull();
    });

    it('місцевість на неігровій клітинці не малюється', () => {
        const { container } = render(
            <BattleMap
                map={{
                    ...square,
                    blocked: ['1:1'],
                    terrain: {
                        '1:1': { kind: 'wall' },
                        '2:1': { kind: 'wall' },
                    },
                }}
                participants={[]}
            />
        );

        expect(container.querySelectorAll('[data-terrain]')).toHaveLength(1);
    });

    it('шар шаблону: клітинки шаблону підсвічені, точка наведення яскравіша', () => {
        const marks = new Map([
            ['1:1', 'template' as const],
            ['2:1', 'template' as const],
        ]);

        const { container } = render(
            <BattleMap
                map={square}
                participants={people}
                view={{ marks, aim: { x: 1, y: 1 } }}
            />
        );

        const cells = container.querySelectorAll('[data-template-cell]');

        expect(
            [...cells].map((c) => c.getAttribute('data-template-cell'))
        ).toEqual(['1:1', '2:1']);
        expect(cells[0].getAttribute('stroke')).toBe('#c4a6ff');
        expect(
            container.querySelector('[data-template-aim="1:1"]')
        ).not.toBeNull();
    });

    it('превʼю шаблону пульсує хвилею від центру: затримка росте з відстанню клітинки', () => {
        const marks = new Map([
            ['1:1', 'template' as const],
            ['2:1', 'template' as const],
            ['3:1', 'template' as const],
        ]);

        const { container } = render(
            <BattleMap
                map={square}
                participants={people}
                view={{ marks, aim: { x: 1, y: 1 }, pulseFrom: { x: 1, y: 1 } }}
            />
        );

        const cells = [
            ...container.querySelectorAll<SVGElement>('[data-template-cell]'),
        ];

        expect(cells.map((c) => c.getAttribute('data-pulse-step'))).toEqual([
            '0',
            '1',
            '2',
        ]);
        expect(
            cells.every((c) => c.classList.contains('battle-map-pulse'))
        ).toBe(true);
        expect(cells.map((c) => c.style.animationDelay)).toEqual([
            '0ms',
            '130ms',
            '260ms',
        ]);
        expect(
            container
                .querySelector('[data-template-aim="1:1"]')
                ?.getAttribute('data-pulse-step')
        ).toBe('0');
    });

    it('зміна точки наведення перемонтовує шар шаблону, тож хвиля стартує разом для всіх клітинок', () => {
        const marks = new Map([
            ['1:1', 'template' as const],
            ['2:1', 'template' as const],
        ]);

        const { container, rerender } = render(
            <BattleMap
                map={square}
                participants={people}
                view={{ marks, aim: { x: 1, y: 1 }, pulseFrom: { x: 1, y: 1 } }}
            />
        );

        const before = container.querySelector('[data-template-cell="2:1"]');

        rerender(
            <BattleMap
                map={square}
                participants={people}
                view={{
                    marks: new Map(marks),
                    aim: { x: 1, y: 1 },
                    pulseFrom: { x: 1, y: 1 },
                }}
            />
        );

        expect(container.querySelector('[data-template-cell="2:1"]')).toBe(
            before
        );

        rerender(
            <BattleMap
                map={square}
                participants={people}
                view={{
                    marks: new Map([
                        ['2:1', 'template' as const],
                        ['3:1', 'template' as const],
                    ]),
                    aim: { x: 2, y: 1 },
                    pulseFrom: { x: 2, y: 1 },
                }}
            />
        );

        expect(container.querySelector('[data-template-cell="2:1"]')).not.toBe(
            before
        );
        expect(
            container
                .querySelector('[data-template-layer]')
                ?.getAttribute('data-template-layer')
        ).toBe('2:1/2:1');
    });
});

describe('BattleMap: полеглі', () => {
    it('мертвий і непритомний не мають токена на карті', () => {
        const dead = {
            ...at('x', 1, 1),
            combatStats: {
                ...base.combatStats,
                status: 'dead' as const,
                currentHp: 0,
            },
        };

        const down = {
            ...at('y', 2, 1),
            combatStats: {
                ...base.combatStats,
                status: 'unconscious' as const,
                currentHp: 0,
            },
        };

        const { container } = render(
            <BattleMap map={square} participants={[...people, dead, down]} />
        );

        expect(container.querySelector('[data-fx-participant="x"]')).toBeNull();
        expect(container.querySelector('[data-fx-participant="y"]')).toBeNull();
        expect(
            container.querySelector('[data-fx-participant="h"]')
        ).not.toBeNull();
    });
});

describe('спливне число шкоди', () => {
    const hit = (
        p: BattleParticipant,
        currentHp: number,
        status = p.combatStats.status
    ) => ({ ...p, combatStats: { ...p.combatStats, currentHp, status } });

    it("над жетоном з'являється «−N» червоним і «+N» при лікуванні", () => {
        const h = at('h', 0, 0);

        const { container, rerender } = render(
            <BattleMap map={square} participants={[h]} />
        );

        expect(container.querySelector('[data-map-hit-float="h"]')).toBeNull();

        rerender(
            <BattleMap
                map={square}
                participants={[hit(h, h.combatStats.currentHp - 7)]}
            />
        );

        expect(
            container.querySelector('[data-map-hit-float="h"]')?.textContent
        ).toBe('−7');

        rerender(
            <BattleMap
                map={square}
                participants={[hit(h, h.combatStats.currentHp - 2)]}
            />
        );

        expect(
            container.querySelector('[data-map-hit-float="h"]')?.textContent
        ).toBe('+5');
    });

    it('смертельний удар показує число, хоча жетон зникає', () => {
        const h = at('h', 0, 0);

        const { container, rerender } = render(
            <BattleMap map={square} participants={[h]} />
        );

        rerender(
            <BattleMap
                map={square}
                participants={[hit(h, 0, CombatStatus.DEAD)]}
            />
        );

        expect(container.querySelector('[data-map-hud="h"]')).toBeNull();
        expect(
            container.querySelector('[data-map-hit-float="h"]')?.textContent
        ).toBe(`−${h.combatStats.currentHp}`);
    });
});

// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MazeToolbar } from '../MazeToolbar';

import '@/lib/test/install-systems';
import { clickCell } from '@/components/battle/map/__tests__/grid-pointer';
import { BattleMapPanel } from '@/components/battle/map/panels/BattleMapPanel';
import {
    mazeMap,
    RO,
} from '@/components/battle/modes/maze/__tests__/maze-fixtures';
import { MazeViewProvider } from '@/components/battle/modes/maze/view/MazeViewProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { type MazeTools, useMazeView } from '@/lib/hooks/battle/modes/maze';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { MazeConfig } from '@/types/battle-grid';

vi.mock('@/components/battle/use-system-battle-ui', () => ({
    useSystemBattleUi: () => ({}),
    useSystemFx: () => undefined,
}));

// the tools are a lazy chunk in the app, here they are there at once
vi.mock(
    '@/components/battle/map/panels/LazyMapDmTools',
    () => import('@/components/battle/map/panels/MapDmTools')
);

enableRealIntl();

afterEach(cleanup);

vi.stubGlobal('ResizeObserver', RO);

function openModeGroup(view: ReturnType<typeof render>) {
    const group = view.queryByRole('button', { name: 'Тип карти' });

    if (group) fireEvent.click(group);
}

function panel({
    isDM = true,
    phone = false,
    maze = {} as Partial<MazeConfig>,
} = {}) {
    const scene = fakeScene({ isDM, map: mazeMap(maze) });

    const mutate = vi.fn();

    Object.assign(scene.value.actions, {
        maze: { mutate, mutateAsync: vi.fn(), isPending: false },
    });

    const Wrapper = scene.wrapper;

    const view = render(
        <Wrapper>
            <TooltipProvider>
                <BattleMapPanel phone={phone} />
            </TooltipProvider>
        </Wrapper>
    );

    openModeGroup(view);

    return { ...view, mutate };
}

describe('MazeToolbar', () => {
    it('гравець не бачить інструментів лабіринту', () => {
        const { queryByRole } = panel({ isDM: false });

        expect(queryByRole('button', { name: 'Згенерувати' })).toBeNull();
        expect(queryByRole('button', { name: 'Правити' })).toBeNull();
    });

    it('у лабіринті палітра має групу «Тип карти», а групи «Вигляд» немає', () => {
        const { container } = panel();

        expect(
            container.querySelector('[data-palette-group="mode"]')
        ).toBeTruthy();
        expect(
            container.querySelector('[data-palette-group="look"]')
        ).toBeNull();
    });

    it('на телефоні інструментів лабіринту немає', () => {
        const { queryByRole } = panel({ phone: true });

        expect(queryByRole('button', { name: 'Згенерувати' })).toBeNull();
        expect(queryByRole('button', { name: 'Поставити' })).not.toBeNull();
    });

    it('ДМ до першого кроку: «Згенерувати», «Перетасувати» і «Розкидати старти», без «Місцевість»', () => {
        const { getByRole, queryByRole } = panel();

        expect(getByRole('button', { name: 'Згенерувати' })).toBeTruthy();
        expect(getByRole('button', { name: 'Розкидати старти' })).toBeTruthy();
        expect(getByRole('button', { name: 'Перетасувати' })).toBeTruthy();
        expect(queryByRole('button', { name: 'Місцевість' })).toBeNull();
    });

    it('після першого кроку — «Перетасувати», без «Розкидати старти»', () => {
        const { getByRole, queryByRole } = panel({ maze: { moved: true } });

        expect(getByRole('button', { name: 'Перетасувати' })).toBeTruthy();
        expect(queryByRole('button', { name: 'Згенерувати' })).toBeNull();
        expect(queryByRole('button', { name: 'Розкидати старти' })).toBeNull();
    });

    it('«Динамічне світло» шле map-light darkness, а при darkness — скидає', () => {
        const scene = fakeScene({ isDM: true, map: mazeMap({}) });

        const Wrapper = scene.wrapper;

        const view = render(
            <Wrapper>
                <TooltipProvider>
                    <BattleMapPanel phone={false} />
                </TooltipProvider>
            </Wrapper>
        );

        openModeGroup(view);

        const { getByRole } = view;

        const button = getByRole('button', { name: 'Динамічне світло' });

        expect(button.getAttribute('aria-pressed')).toBe('false');
        fireEvent.click(button);
        expect(scene.value.actions.mapLight.mutate).toHaveBeenCalledWith({
            ambientLight: 'darkness',
        });
    });

    it('«Підміна» відкриває діалог підміни союзників', () => {
        const { getByRole } = panel();

        fireEvent.click(getByRole('button', { name: 'Підміна' }));

        expect(getByRole('dialog').textContent).toContain(
            'Повернути союзників'
        );
    });

    it('«Згенерувати» відкриває діалог і надсилає генерацію з випадковим виходом', () => {
        const { getByRole, mutate } = panel({ maze: { difficulty: 'hard' } });

        fireEvent.click(getByRole('button', { name: 'Згенерувати' }));

        const dialog = getByRole('dialog');

        fireEvent.click(
            [...dialog.ownerDocument.querySelectorAll('button')].find(
                (b) => b.textContent === 'Згенерувати' && b.getAttribute('form')
            )!
        );

        expect(mutate).toHaveBeenCalledWith(
            {
                op: 'generate',
                difficulty: 'hard',
                teleportPairs: 1,
                fogPatches: 2,
                exit: null,
                shape: 'square',
            },
            undefined
        );
    });

    it('«Вигляд» відкриває панель замість діалогу, Esc закриває', () => {
        const { getByRole, queryByRole, container } = panel();

        fireEvent.click(getByRole('button', { name: 'Вигляд' }));

        expect(queryByRole('dialog')).toBeNull();
        expect(
            container.ownerDocument.querySelector(
                '[data-slot="maze-look-panel"]'
            )
        ).not.toBeNull();

        fireEvent.keyDown(window, { key: 'Escape' });
        fireEvent.keyDown(window, { key: 'Escape' });

        expect(
            container.ownerDocument.querySelector(
                '[data-slot="maze-look-panel"]'
            )
        ).toBeNull();
    });

    it('«Лампи» — окремий інструмент: вмикає панель світла, повторний клік вимикає', () => {
        const { getByRole, container } = panel();

        const light = getByRole('button', { name: 'Лампи' });

        fireEvent.click(light);

        expect(
            getByRole('button', { name: 'Лампи' }).getAttribute('aria-pressed')
        ).toBe('true');
        expect(getByRole('button', { name: 'Ліхтар' })).toBeTruthy();

        fireEvent.click(getByRole('button', { name: 'Лампи' }));

        expect(
            container.ownerDocument.querySelector(
                '[data-slot="maze-look-panel"]'
            )
        ).toBeNull();
    });

    it('«Темрява» перемикає світло', () => {
        const { getByRole, mutate } = panel({ maze: { dark: true } });

        const dark = getByRole('button', { name: 'Темрява (пропуск ходів)' });

        expect(dark.getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(dark);

        expect(mutate).toHaveBeenCalledWith(
            { op: 'dark', on: false },
            undefined
        );
    });

    it('«Правити» вимикає «Поставити», Esc виходить', () => {
        const { getByRole } = panel();

        fireEvent.click(getByRole('button', { name: 'Поставити' }));
        fireEvent.click(getByRole('button', { name: 'Правити' }));

        expect(
            getByRole('button', { name: 'Правити' }).getAttribute(
                'aria-pressed'
            )
        ).toBe('true');
        expect(
            getByRole('button', { name: 'Поставити' }).getAttribute(
                'aria-pressed'
            )
        ).toBe('false');
        expect(
            getByRole('button', { name: 'Стіни' }).getAttribute('aria-pressed')
        ).toBe('true');

        fireEvent.keyDown(window, { key: 'Escape' });
        fireEvent.keyDown(window, { key: 'Escape' });

        expect(
            getByRole('button', { name: 'Правити', hidden: true }).getAttribute(
                'aria-pressed'
            )
        ).toBe('false');
    });

    it('у режимі «Правити» ребра клікабельні, клік ставить стіну', () => {
        const { getByRole, container, mutate } = panel({
            maze: { walls: ['2:2:s'] },
        });

        expect(container.querySelector('[data-maze-edge]')).toBeNull();

        fireEvent.click(getByRole('button', { name: 'Правити' }));

        expect(container.querySelectorAll('[data-maze-edge]')).toHaveLength(
            7 * 6 + 8 * 5
        );

        fireEvent.pointerDown(
            container.querySelector('[data-maze-edge="1:1:e"]')!,
            { button: 0 }
        );
        fireEvent.pointerUp(window);

        expect(mutate).toHaveBeenCalledTimes(1);
        expect(mutate.mock.calls[0][0]).toEqual({
            op: 'walls',
            add: ['1:1:e'],
            remove: [],
        });
    });

    it('підрежим «Туман»: клік по клітинці вмикає туман', () => {
        const { getByRole, container, mutate } = panel();

        fireEvent.click(getByRole('button', { name: 'Правити' }));
        fireEvent.click(getByRole('button', { name: 'Туман' }));

        expect(container.querySelector('[data-maze-edge]')).toBeNull();

        clickCell(container, { x: 3, y: 3 });

        expect(mutate).toHaveBeenCalledWith(
            { op: 'fog', cells: ['3:3'], on: true },
            undefined
        );
    });
});

function ToolbarWithAsHero() {
    const { asHero } = useMazeView();

    const tools: MazeTools = {
        state: {
            canGenerate: false,
            tool: 'none',
            dark: false,
            dynamicLight: false,
            awaitingExit: false,
            heroes: [{ id: 'me', name: 'Фрейда' }],
        },
        actions: {
            setTool: vi.fn(),
            clickCell: vi.fn(),
            toggleDark: vi.fn(),
            toggleDynamicLight: vi.fn(),
            scatterStarts: vi.fn(),
            generate: vi.fn(),
            reshuffle: vi.fn(),
        },
        editing: null,
        asHero,
        illusion: { pairs: [], groups: [], set: vi.fn(), clear: vi.fn() },
        look: {} as MazeTools['look'],
    };

    return (
        <>
            <span data-testid="as-hero">{asHero.id ?? 'off'}</span>
            <MazeToolbar tools={tools} tall={false} />
            <button type="button" onClick={() => asHero.set('me')}>
                pick
            </button>
        </>
    );
}

describe('«Очима гравця» завжди можна вимкнути', () => {
    it('після вибору героя меню ока має «Вимкнено», що повертає погляд ДМ', () => {
        const s = fakeScene({
            isDM: true,
            map: mazeMap({ exit: { x: 7, y: 0 } }),
        });

        const Wrapper = ({ children }: { children: ReactNode }) => (
            <s.wrapper>
                <MazeViewProvider>{children}</MazeViewProvider>
            </s.wrapper>
        );

        render(<ToolbarWithAsHero />, { wrapper: Wrapper });

        fireEvent.click(screen.getByText('pick'));
        expect(screen.getByTestId('as-hero').textContent).toBe('me');

        fireEvent.click(screen.getByRole('button', { name: 'Очима гравця' }));
        fireEvent.click(screen.getByRole('button', { name: 'Вимкнено' }));
        expect(screen.getByTestId('as-hero').textContent).toBe('off');
    });
});

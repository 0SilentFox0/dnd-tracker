// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
    EDGE_LIMIT_NOTICE,
    EDGES_STRIPPED_NOTICE,
    NO_PLAYABLE_NOTICE,
    useBattleMapEditor,
} from '../useBattleMapEditor';

import { DEFAULT_BATTLE_MAP } from '@/lib/constants/battle';
import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { allInteriorEdges } from '@/lib/utils/battle/grid';
import type { BattleMapConfig } from '@/types/battle/grid';

describe('useBattleMapEditor', () => {
    it('вимкнено → value null; увімкнено → дефолт', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        expect(result.current.state.value).toBeNull();
        act(() => result.current.actions.setEnabled(true));
        expect(result.current.state.value).toEqual(DEFAULT_BATTLE_MAP);
    });

    it('штрих працює тільки з активним інструментом', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        act(() => result.current.actions.onStroke([{ x: 1, y: 1 }]));
        expect(result.current.state.map.blocked).toBeUndefined();

        act(() => result.current.actions.setTool('blocked'));
        act(() =>
            result.current.actions.onStroke([
                { x: 1, y: 1 },
                { x: 2, y: 1 },
            ])
        );
        expect(result.current.state.map.blocked).toEqual(['1:1', '2:1']);
    });

    it('ребра понад ліміт — сповіщення, карта без змін', () => {
        const limits = MAP_LIMITS as { inlineMaxEdges: number };

        const original = limits.inlineMaxEdges;

        limits.inlineMaxEdges = 20;

        try {
            const small = { cols: 30, rows: 30, background: null, opacity: 1 };

            const edges = allInteriorEdges(small).filter((e) =>
                e.endsWith(':e')
            );

            const { result } = renderHook(() =>
                useBattleMapEditor({ ...small, walls: edges.slice(0, 20) })
            );

            act(() => result.current.actions.setTool('edge-wall'));
            act(() =>
                result.current.edgeEditing?.onCommit(edges.slice(20, 21), [])
            );
            expect(result.current.state.notice).toBe(EDGE_LIMIT_NOTICE);
            expect(result.current.state.map.walls).toHaveLength(20);
        } finally {
            limits.inlineMaxEdges = original;
        }
    });

    it('небезпека без підпису не пише label', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        act(() => result.current.actions.setTool('hazard'));
        act(() => result.current.actions.onStroke([{ x: 4, y: 3 }]));
        expect(result.current.state.map.terrain?.['4:3']).toEqual({
            kind: 'hazard',
            damage: { dice: '1d6', type: 'fire' },
        });
    });

    it('палітра: непрохідне, небезпека з підписом, стерти', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        act(() => result.current.actions.setTool('wall'));
        act(() => result.current.actions.onStroke([{ x: 3, y: 3 }]));
        expect(result.current.state.map.terrain).toEqual({
            '3:3': { kind: 'wall' },
        });

        act(() => result.current.actions.setBrush({ label: 'Вогняна стіна' }));
        act(() => result.current.actions.setTool('hazard'));
        act(() => result.current.actions.onStroke([{ x: 4, y: 3 }]));
        expect(result.current.state.map.terrain?.['4:3']).toEqual({
            kind: 'hazard',
            label: 'Вогняна стіна',
            damage: { dice: '1d6', type: 'fire' },
        });

        act(() =>
            result.current.actions.setBrush({
                dice: '2d4+1',
                damageType: 'acid',
            })
        );
        expect(result.current.brush).toEqual({
            label: 'Вогняна стіна',
            dice: '2d4+1',
            damageType: 'acid',
        });
        act(() => result.current.actions.onStroke([{ x: 5, y: 3 }]));
        expect(result.current.state.map.terrain?.['5:3']?.damage).toEqual({
            dice: '2d4+1',
            type: 'acid',
        });

        act(() => result.current.actions.setTool('erase'));
        act(() => result.current.actions.onStroke([{ x: 5, y: 3 }]));

        act(() => result.current.actions.setTool('erase'));
        act(() =>
            result.current.actions.onStroke([
                { x: 3, y: 3 },
                { x: 4, y: 3 },
            ])
        );
        expect(result.current.state.map.terrain).toBeUndefined();
    });

    it('непрохідні клітинки рахуються в правилі 2×2', () => {
        const { result } = renderHook(() =>
            useBattleMapEditor({
                cols: 4,
                rows: 4,
                background: null,
                opacity: 1,
            })
        );

        act(() => result.current.actions.setTool('wall'));
        act(() =>
            result.current.actions.onStroke([
                { x: 0, y: 0 },
                { x: 2, y: 0 },
                { x: 0, y: 2 },
                { x: 2, y: 2 },
                { x: 1, y: 1 },
            ])
        );
        expect(result.current.state.notice).toBe(NO_PLAYABLE_NOTICE);
        expect(result.current.state.map.terrain).toBeUndefined();
    });

    it('збережена карта відкривається з полями, фон не змінюється', () => {
        const initial = {
            cols: 6,
            rows: 6,
            background: 'https://x.supabase.co/a.webp',
            opacity: 0.5,
        };

        const { result } = renderHook(() => useBattleMapEditor(initial));

        act(() =>
            result.current.actions.setMargins({
                top: 1,
                right: 1,
                bottom: 1,
                left: 1,
            })
        );
        expect(result.current.state.map.blocked).toHaveLength(20);
        expect(result.current.state.value?.background).toBe(initial.background);
        expect(result.current.state.margins.top).toBe(1);
    });

    it('зміна розміру зберігає поля й відкидає зайве', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        act(() =>
            result.current.actions.setMargins({
                top: 1,
                right: 1,
                bottom: 1,
                left: 1,
            })
        );
        act(() => result.current.actions.setSize(10, 10));
        expect(result.current.state.map.blocked).toHaveLength(100 - 64);
    });

    it('maxSide: 200 приймає 150, без опції — кламп до 60', () => {
        const big = renderHook(() =>
            useBattleMapEditor(null, { maxSide: { photo: 200, tile: 200 } })
        );

        act(() => big.result.current.actions.setSize(150, 150));
        expect(big.result.current.state.map).toMatchObject({
            cols: 150,
            rows: 150,
        });

        const small = renderHook(() => useBattleMapEditor(null));

        act(() => small.result.current.actions.setSize(150, 150));
        expect(small.result.current.state.map).toMatchObject({
            cols: 60,
            rows: 60,
        });
    });

    it('maxSide follows the current background, not the initial one', () => {
        const maxSide = { photo: 60, tile: 200 };

        const photo = renderHook(() =>
            useBattleMapEditor(
                {
                    cols: 40,
                    rows: 40,
                    opacity: 0.3,
                    background: 'https://x/a.png',
                },
                { maxSide }
            )
        );

        act(() => photo.result.current.actions.setBackground(null));
        act(() => photo.result.current.actions.setSize(120, 120));
        expect(photo.result.current.state.map).toMatchObject({
            cols: 120,
            rows: 120,
        });

        const tile = renderHook(() =>
            useBattleMapEditor(
                { cols: 150, rows: 150, opacity: 0.3, background: null },
                { maxSide }
            )
        );

        act(() => tile.result.current.actions.setBackground('https://x/a.png'));
        act(() => tile.result.current.actions.setSize(150, 150));
        expect(tile.result.current.state.map).toMatchObject({
            cols: 60,
            rows: 60,
        });
    });

    it('зменшення розміру перетискає поля', () => {
        const { result } = renderHook(() =>
            useBattleMapEditor({
                cols: 12,
                rows: 12,
                background: null,
                opacity: 1,
            })
        );

        act(() =>
            result.current.actions.setMargins({
                top: 8,
                right: 0,
                bottom: 0,
                left: 0,
            })
        );
        act(() => result.current.actions.setSize(12, 4));
        expect(result.current.state.margins.top).toBe(2);
        expect(result.current.state.map.rows).toBe(4);
    });

    it('малювання не залишає менше 2×2 вільних клітинок', () => {
        const { result } = renderHook(() =>
            useBattleMapEditor({
                cols: 4,
                rows: 4,
                background: null,
                opacity: 1,
                blocked: [
                    '0:0',
                    '1:0',
                    '2:0',
                    '3:0',
                    '0:1',
                    '1:1',
                    '2:1',
                    '3:1',
                    '2:2',
                ],
            })
        );

        act(() => result.current.actions.setTool('blocked'));
        act(() => result.current.actions.onStroke([{ x: 1, y: 2 }]));
        expect(result.current.state.map.blocked).toHaveLength(9);
        expect(result.current.state.notice).toBe(NO_PLAYABLE_NOTICE);
        act(() => result.current.actions.setTool('erase'));
        act(() => result.current.actions.onStroke([{ x: 2, y: 2 }]));
        expect(result.current.state.map.blocked).toHaveLength(8);
        expect(result.current.state.notice).toBeNull();
    });

    it('setSize/setMargins без вільної 2×2 показують повідомлення', () => {
        const { result } = renderHook(() =>
            useBattleMapEditor({
                cols: 4,
                rows: 4,
                background: null,
                opacity: 1,
            })
        );

        act(() =>
            result.current.actions.setMargins({
                top: 2,
                right: 0,
                bottom: 2,
                left: 0,
            })
        );
        expect(result.current.state.notice).toBeTruthy();
        expect(result.current.state.margins.top).toBe(0);
        act(() =>
            result.current.actions.setMargins({
                top: 1,
                right: 0,
                bottom: 0,
                left: 0,
            })
        );
        expect(result.current.state.notice).toBeNull();
    });

    it('setSize відхиляє розмір без вільної 2×2 і лишає карту', () => {
        const blocked = ['1:0', '1:1', '3:0', '3:1'];

        const { result } = renderHook(() =>
            useBattleMapEditor({
                cols: 4,
                rows: 4,
                background: null,
                opacity: 1,
                blocked,
            })
        );

        act(() => result.current.actions.setSize(4, 2));
        expect(result.current.state.notice).toBe(NO_PLAYABLE_NOTICE);
        expect(result.current.state.map.rows).toBe(4);
    });

    it('notice зникає, коли вимикають інструмент або карту', () => {
        const { result } = renderHook(() =>
            useBattleMapEditor({
                cols: 4,
                rows: 4,
                background: null,
                opacity: 1,
            })
        );

        act(() =>
            result.current.actions.setMargins({
                top: 2,
                right: 0,
                bottom: 2,
                left: 0,
            })
        );
        expect(result.current.state.notice).toBeTruthy();
        act(() => result.current.actions.setTool(null));
        expect(result.current.state.notice).toBeNull();

        act(() =>
            result.current.actions.setMargins({
                top: 2,
                right: 0,
                bottom: 2,
                left: 0,
            })
        );
        expect(result.current.state.notice).toBeTruthy();
        act(() => result.current.actions.setEnabled(false));
        expect(result.current.state.notice).toBeNull();
    });

    it('рух: вісь вмикає з типовою швидкістю, реверс, пауза, вимкнення; змінa фону не губить рух', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        act(() => result.current.actions.setEnabled(true));
        expect(result.current.state.map.motion ?? null).toBeNull();

        act(() => result.current.motionTool?.setAxis('y'));
        expect(result.current.state.map.motion).toEqual({
            axis: 'y',
            speed: 2.5,
        });

        act(() => result.current.motionTool?.reverse());
        expect(result.current.state.map.motion).toEqual({
            axis: 'y',
            speed: -2.5,
        });

        act(() => result.current.actions.setBackground('https://x.test/a.png'));
        expect(result.current.state.map.motion).toEqual({
            axis: 'y',
            speed: -2.5,
        });

        act(() => result.current.motionTool?.turnOff());
        expect(result.current.state.map.motion).toBeNull();
    });

    it('початкова карта з motion лишається у value', () => {
        const { result } = renderHook(() =>
            useBattleMapEditor({
                ...DEFAULT_BATTLE_MAP,
                motion: { axis: 'x', speed: 1 },
            })
        );

        expect(result.current.state.value?.motion).toEqual({
            axis: 'x',
            speed: 1,
        });
    });

    it('switching the grid either way clears walls, bars and doors', () => {
        const { result } = renderHook(() =>
            useBattleMapEditor({
                ...DEFAULT_BATTLE_MAP,
                walls: ['1:1:e'],
                bars: ['2:2:s'],
                doors: { '3:3:e': { open: false } },
            })
        );

        const empty = () => {
            const { walls, bars, doors } = result.current.state.map;

            expect([walls, bars, doors]).toEqual([
                undefined,
                undefined,
                undefined,
            ]);
        };

        act(() => result.current.actions.setGridType('hex'));
        empty();

        act(() => result.current.actions.setTool('edge-wall'));
        act(() => result.current.edgeEditing?.onCommit(['1:1:ne'], []));
        expect(result.current.state.map.walls).toEqual(['1:1:ne']);

        act(() => result.current.actions.setGridType('square'));
        empty();
    });

    it('ввімкнення лабіринту прибирає core-стіни й ґрати', () => {
        const { result } = renderHook(() =>
            useBattleMapEditor({
                ...DEFAULT_BATTLE_MAP,
                walls: ['1:1:e'],
                bars: ['2:2:s'],
            })
        );

        act(() => result.current.actions.setMode('maze', true));

        expect(result.current.state.map.maze).toBeDefined();
        expect(result.current.state.map.walls).toBeUndefined();
        expect(result.current.state.map.bars).toBeUndefined();
        expect(result.current.state.notice).toBe(EDGES_STRIPPED_NOTICE);
    });

    it('ввімкнення лабіринту без core-ребер не показує сповіщення', () => {
        const { result } = renderHook(() =>
            useBattleMapEditor(DEFAULT_BATTLE_MAP)
        );

        act(() => result.current.actions.setMode('maze', true));

        expect(result.current.state.notice).toBeNull();
    });

    it('edge-door: ставить замкнені двері за перемикачем і прибирає повторним кліком', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        act(() => result.current.actions.setEnabled(true));
        act(() => result.current.actions.setTool('edge-door'));
        act(() => result.current.actions.setDoorLocked(true));
        act(() => result.current.edgeEditing?.onCommit(['2:2:e'], []));
        expect(result.current.state.map.doors).toEqual({
            '2:2:e': { open: false, locked: true },
        });
        expect([...(result.current.edgeEditing?.existing ?? [])]).toEqual([
            '2:2:e',
        ]);
        act(() => result.current.edgeEditing?.onCommit([], ['2:2:e']));
        expect(result.current.state.map.doors).toBeUndefined();
    });

    it('look tool: lamp and floor edits land in value', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        act(() => result.current.actions.setEnabled(true));
        act(() => result.current.look?.setTool('light'));
        act(() => result.current.look?.slot.clickCell({ x: 2, y: 3 }));

        expect(result.current.state.value?.lights).toEqual([
            expect.objectContaining({ x: 2, y: 3 }),
        ]);

        act(() => result.current.look?.look.pickWall('brick'));

        expect(result.current.state.value?.look?.wall).toBe('brick');
    });

    it('look tool and cell tools are mutually exclusive', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        act(() => result.current.actions.setTool('blocked'));
        act(() => result.current.look?.setTool('paint'));

        expect(result.current.state.tool).toBeNull();
        expect(result.current.look?.active).toBe(true);

        act(() => result.current.actions.setTool('blocked'));

        expect(result.current.state.tool).toBe('blocked');
        expect(result.current.look?.active).toBe(false);
    });

    it('a map mode turns the look tool off', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        act(() => result.current.actions.setEnabled(true));
        act(() => result.current.actions.setMode('maze', true));

        expect(result.current.look).toBeNull();
    });

    it('start zones are clipped when the map size changes, dropped when none survive', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        act(() => result.current.actions.setEnabled(true));
        act(() =>
            result.current.actions.setStartZones({
                ally: [{ x: 0, y: 0, w: 1, h: 1 }],
                enemy: [{ x: 8, y: 0, w: 4, h: 1 }],
            })
        );
        expect(result.current.state.map.startZones?.ally).toHaveLength(1);

        act(() => result.current.actions.setSize(10, 9));
        expect(result.current.state.map.startZones).toEqual({
            ally: [{ x: 0, y: 0, w: 1, h: 1 }],
            enemy: [{ x: 8, y: 0, w: 2, h: 1 }],
        });

        act(() => result.current.actions.setSize(5, 5));
        expect(result.current.state.map.startZones).toEqual({
            ally: [{ x: 0, y: 0, w: 1, h: 1 }],
            enemy: [],
        });
    });

    it('start zones are dropped when the background is replaced', () => {
        const { result } = renderHook(() => useBattleMapEditor(null));

        act(() => result.current.actions.setEnabled(true));
        act(() =>
            result.current.actions.setStartZones({ ally: [], enemy: [{ x: 0, y: 0, w: 2, h: 2 }] })
        );
        act(() => result.current.actions.setBackground('/maps/other.png'));
        expect(result.current.state.map.startZones).toBeUndefined();
    });
});

describe('a baked picture in the setup of a battle', () => {
    const baked: BattleMapConfig = {
        cols: 16,
        rows: 14,
        background: 'https://cdn.test/baked.webp',
        backgroundCols: 16,
        backgroundRows: 14,
        opacity: 1,
        walls: ['1:1:e'],
        artBaked: true,
    };

    it('stays on its cells when the size changes', () => {
        const { result } = renderHook(() => useBattleMapEditor(baked));

        act(() => result.current.actions.setSize(22, 14));

        expect(result.current.state.map).toEqual({ ...baked, cols: 22 });
    });

    it('a plain picture is still fitted to the new size', () => {
        const { artBaked: _baked, ...photo } = baked;

        const { result } = renderHook(() => useBattleMapEditor(photo));

        act(() => result.current.actions.setSize(22, 14));

        expect(result.current.state.map).not.toHaveProperty('backgroundCols');
        expect(result.current.state.map).not.toHaveProperty('backgroundRows');
    });

    it('another picture is not a baked one', () => {
        const { result } = renderHook(() => useBattleMapEditor(baked));

        act(() => result.current.actions.setBackground('https://cdn.test/photo.webp'));

        expect(result.current.state.map.artBaked).toBeUndefined();
        expect(result.current.state.map.walls).toEqual(['1:1:e']);
    });
});

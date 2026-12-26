import { describe, expect, it } from 'vitest';

import { mergeLibraryHeader } from '@/lib/utils/battle/map-storage/merge-header';
import type { BattleMapConfig } from '@/types/battle/grid';

const base: BattleMapConfig = {
    cols: 10,
    rows: 10,
    background: null,
    opacity: 0.3,
};

describe('mergeLibraryHeader', () => {
    it('клітинка змінена лише в бою — лишається', () => {
        const out = mergeLibraryHeader(base, base, {
            ...base,
            terrain: { '1:1': { kind: 'hazard' } },
        });

        expect(out.terrain).toEqual({ '1:1': { kind: 'hazard' } });
    });

    it('клітинка змінена в бібліотеці — нова', () => {
        const out = mergeLibraryHeader(
            base,
            { ...base, terrain: { '1:1': { kind: 'difficult' } } },
            base
        );

        expect(out.terrain).toEqual({ '1:1': { kind: 'difficult' } });
    });

    it('змінена в обох — бібліотека', () => {
        const out = mergeLibraryHeader(
            { ...base, terrain: { '1:1': { kind: 'hazard' } } },
            { ...base, terrain: { '1:1': { kind: 'difficult' } } },
            { ...base, terrain: { '1:1': { kind: 'barrier' } } }
        );

        expect(out.terrain).toEqual({ '1:1': { kind: 'difficult' } });
    });

    it('зона заклинання лишається, навіть якщо бібліотека змінила клітинку', () => {
        const zone = { kind: 'hazard', zoneId: 'z', untilRound: 4 } as const;

        const out = mergeLibraryHeader(
            { ...base, terrain: { '1:1': { kind: 'hazard' } } },
            { ...base, terrain: { '1:1': { kind: 'difficult' } } },
            { ...base, terrain: { '1:1': zone } }
        );

        expect(out.terrain).toEqual({ '1:1': zone });
    });

    it('фон: змінений у бою і не в бібліотеці — бойовий; змінений у бібліотеці — новий', () => {
        expect(
            mergeLibraryHeader(base, base, {
                ...base,
                background: 'battle.png',
            }).background
        ).toBe('battle.png');
        expect(
            mergeLibraryHeader(base, { ...base, background: 'lib.png' }, base)
                .background
        ).toBe('lib.png');
    });

    describe('a picture and its scale go together', () => {
        const picture = (url: string, cols: number): Partial<BattleMapConfig> => ({
            background: url,
            backgroundCols: cols,
            backgroundRows: 10,
        });

        const baked = (url: string, cols: number): BattleMapConfig => ({
            ...base,
            ...picture(url, cols),
            artBaked: true,
        });

        it('a picture baked anew in the library replaces the one of the battle whole', () => {
            const out = mergeLibraryHeader(
                baked('old.png', 10),
                { ...baked('new.png', 16), cols: 16 },
                { ...base, background: 'battle.png' }
            );

            expect(out).toEqual({ ...baked('new.png', 16), cols: 16 });
        });

        it('a picture put in the battle keeps its own scale and is never taken for a baked one', () => {
            const old = { ...base, ...picture('old.png', 10) };

            const out = mergeLibraryHeader(
                old,
                { ...old, artBaked: true, gridOffset: { x: 0.5, y: 0 } },
                { ...base, background: 'battle.png' }
            );

            expect(out).toEqual({ ...base, background: 'battle.png' });
        });

        it('a scale changed in the library reaches the same picture in the battle', () => {
            const out = mergeLibraryHeader(
                { ...base, ...picture('old.png', 10) },
                { ...base, ...picture('old.png', 12) },
                { ...base, ...picture('old.png', 10) }
            );

            expect(out.backgroundCols).toBe(12);
        });
    });

    it('weather, motion і spellZones завжди бойові', () => {
        const out = mergeLibraryHeader(
            base,
            { ...base, weather: 'snow' },
            { ...base, weather: 'rain', motion: 'wind' as never }
        );

        expect(out.weather).toBe('rain');
        expect(out.motion).toBe('wind');
    });

    it('startZones бою переживають перепін, навіть коли стара версія бібліотеки їх несе', () => {
        const startZones = { ally: [{ x: 0, y: 0, w: 2, h: 2 }], enemy: [] };

        const out = mergeLibraryHeader(
            { ...base, startZones },
            base,
            { ...base, startZones }
        );

        expect(out.startZones).toEqual(startZones);
    });

    it('walls/bars не потрапляють у шапку', () => {
        const out = mergeLibraryHeader(base, base, {
            ...base,
            walls: ['1:1:e'],
        });

        expect(out).not.toHaveProperty('walls');
    });
});

describe('mergeLibraryHeader doors', () => {
    const door = (open: boolean) => ({ open });

    it('двері покомпонентно: бойове лишається, змінене бібліотекою береться', () => {
        const oldLib = {
            ...base,
            doors: { '1:1:e': door(false), '2:2:e': door(false) },
        };

        const newLib = {
            ...oldLib,
            doors: {
                '1:1:e': door(false),
                '2:2:e': { open: false, locked: true },
            },
        };

        const battle = {
            ...oldLib,
            doors: { '1:1:e': door(true), '2:2:e': door(false) },
        };

        expect(mergeLibraryHeader(oldLib, newLib, battle).doors).toEqual({
            '1:1:e': door(true),
            '2:2:e': { open: false, locked: true },
        });
    });

    it('keeps gridType through a merge', () => {
        const hex: BattleMapConfig = { ...base, gridType: 'hex' };

        expect(mergeLibraryHeader(hex, hex, hex).gridType).toBe('hex');
        expect(
            mergeLibraryHeader(hex, { ...hex, opacity: 0.5 }, hex).gridType
        ).toBe('hex');
    });

    describe('light', () => {
        const lamp = (x: number) => ({ x, y: 1, radius: 3, color: '#ffffff', intensity: 1, flicker: 0 });

        it('library lights change replaces the battle lights', () => {
            const out = mergeLibraryHeader(
                { ...base, lights: [lamp(1)] },
                { ...base, lights: [lamp(2)] },
                { ...base, lights: [lamp(1), lamp(5)] }
            );

            expect(out.lights).toEqual([lamp(2)]);
        });

        it('unchanged library keeps the DM lamps of the battle', () => {
            const out = mergeLibraryHeader(
                { ...base, lights: [lamp(1)] },
                { ...base, lights: [lamp(1)] },
                { ...base, lights: [lamp(1), lamp(5)] }
            );

            expect(out.lights).toEqual([lamp(1), lamp(5)]);
        });

        it('ambientLight always stays with the battle', () => {
            const out = mergeLibraryHeader(
                { ...base, ambientLight: 'dim' },
                { ...base, ambientLight: 'darkness' },
                { ...base, ambientLight: 'bright' }
            );

            expect(out.ambientLight).toBe('bright');
        });

        it('look is three-way', () => {
            const a = { floor: 1, wall: 'stone' };

            const b = { floor: 2, wall: 'stone' };

            const mine = { floor: 3, wall: 'brick' };

            expect(mergeLibraryHeader({ ...base, look: a }, { ...base, look: b }, { ...base, look: mine }).look).toEqual(b);
            expect(mergeLibraryHeader({ ...base, look: a }, { ...base, look: a }, { ...base, look: mine }).look).toEqual(mine);
        });
    });
});

import { describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { mapUpdateSchema } from '@/lib/schemas/battle/battles';
import { battleMapSchema } from '@/lib/schemas/maps/battle-map-config';

const map = { cols: 10, rows: 10, background: null, opacity: 0.3 };

describe('battleMapSchema.background', () => {
    it('приймає null і https, відхиляє інші схеми', () => {
        expect(battleMapSchema.safeParse(map).success).toBe(true);
        expect(
            battleMapSchema.safeParse({
                ...map,
                background: 'https://x.test/a.png',
            }).success
        ).toBe(true);
        expect(
            battleMapSchema.safeParse({
                ...map,
                background: 'http://x.test/a.png',
            }).success
        ).toBe(false);
        expect(
            battleMapSchema.safeParse({
                ...map,
                background: 'javascript:alert(1)',
            }).success
        ).toBe(false);
    });
});

describe('battleMapSchema.blocked', () => {
    it('приймає ключі x:y, відхиляє сміття й надто довгий список', () => {
        expect(
            battleMapSchema.safeParse({ ...map, blocked: ['0:0', '12:3'] })
                .success
        ).toBe(true);
        expect(
            battleMapSchema.safeParse({ ...map, blocked: ['a:b'] }).success
        ).toBe(false);
        expect(
            battleMapSchema.safeParse({ ...map, blocked: ['1,2'] }).success
        ).toBe(false);
        expect(
            battleMapSchema.safeParse({
                ...map,
                blocked: Array(3601).fill('1:1'),
            }).success
        ).toBe(false);
    });
});

describe('battleMapSchema.terrain', () => {
    it('приймає місцевість за ключами x:y, відхиляє невідомий вид, довгий підпис і надто багато записів', () => {
        const terrain = {
            '1:1': { kind: 'wall' },
            '2:2': { kind: 'barrier', untilRound: 3 },
            '3:3': { kind: 'hazard', label: 'Вогонь' },
        };

        expect(battleMapSchema.safeParse({ ...map, terrain }).success).toBe(
            true
        );
        expect(
            battleMapSchema.safeParse({
                ...map,
                terrain: { 'a:b': { kind: 'wall' } },
            }).success
        ).toBe(false);
        expect(
            battleMapSchema.safeParse({
                ...map,
                terrain: { '1:1': { kind: 'lava' } },
            }).success
        ).toBe(false);
        expect(
            battleMapSchema.safeParse({
                ...map,
                terrain: { '1:1': { kind: 'hazard', label: 'x'.repeat(61) } },
            }).success
        ).toBe(false);
        expect(
            battleMapSchema.safeParse({
                ...map,
                terrain: { '1:1': { kind: 'barrier', untilRound: 0 } },
            }).success
        ).toBe(false);
        expect(
            battleMapSchema.safeParse({
                ...map,
                terrain: { '1:1': { kind: 'barrier' } },
            }).success
        ).toBe(false);

        const many = Object.fromEntries(
            Array.from({ length: 3601 }, (_, i) => [`${i}:0`, { kind: 'wall' }])
        );

        expect(
            battleMapSchema.safeParse({ ...map, terrain: many }).success
        ).toBe(false);
    });
});

describe('battleMapSchema.terrain.damage', () => {
    it('зберігає spellId небезпеки від заклинання і відхиляє надто великі кубики', () => {
        const terrain = {
            '1:1': {
                kind: 'hazard',
                damage: { amount: 4, type: 'fire', spellId: 's1' },
            },
        };

        const parsed = battleMapSchema.safeParse({ ...map, terrain });

        expect(
            parsed.success && parsed.data.terrain?.['1:1'].damage?.spellId
        ).toBe('s1');
        expect(
            battleMapSchema.safeParse({
                ...map,
                terrain: {
                    '1:1': {
                        kind: 'hazard',
                        damage: { dice: '99999999d6', type: 'fire' },
                    },
                },
            }).success
        ).toBe(false);
    });
});

describe('battleMapSchema.gridOffset і backgroundCols', () => {
    it('зсув — частки клітинки 0 ≤ v < 1, обидві осі; масштаб фону — додатне число; обидва необовʼязкові й не відкидаються', () => {
        const parsed = battleMapSchema.safeParse({
            ...map,
            gridOffset: { x: 0, y: 0.99 },
            backgroundCols: 15.625,
        });

        expect(parsed.success && parsed.data).toMatchObject({
            gridOffset: { x: 0, y: 0.99 },
            backgroundCols: 15.625,
        });
        expect(
            battleMapSchema.safeParse({ ...map, gridOffset: { x: 1, y: 0 } })
                .success
        ).toBe(false);
        expect(
            battleMapSchema.safeParse({ ...map, gridOffset: { x: -0.1, y: 0 } })
                .success
        ).toBe(false);
        expect(
            battleMapSchema.safeParse({ ...map, gridOffset: { x: 0.5 } })
                .success
        ).toBe(false);
        expect(
            battleMapSchema.safeParse({ ...map, backgroundCols: 0 }).success
        ).toBe(false);
    });
});

describe('battleMapSchema.backgroundRows', () => {
    it('додатне число до 200, необовʼязкове', () => {
        const parsed = battleMapSchema.safeParse({
            ...map,
            backgroundRows: 9.5,
        });

        expect(parsed.success && parsed.data.backgroundRows).toBe(9.5);
        expect(battleMapSchema.safeParse(map).success).toBe(true);
        expect(
            battleMapSchema.safeParse({ ...map, backgroundRows: 0 }).success
        ).toBe(false);
        expect(
            battleMapSchema.safeParse({ ...map, backgroundRows: 202 }).success
        ).toBe(false);
    });
});

describe('battleMapSchema.weather', () => {
    it('приймає 7 видів погоди, null і відсутність; відхиляє невідоме', () => {
        expect(battleMapSchema.safeParse(map).success).toBe(true);
        expect(
            battleMapSchema.safeParse({ ...map, weather: null }).success
        ).toBe(true);

        for (const weather of [
            'rain',
            'storm',
            'snow',
            'blizzard',
            'fog',
            'embers',
            'crypt',
        ]) {
            expect(battleMapSchema.safeParse({ ...map, weather }).success).toBe(
                true
            );
        }

        expect(
            battleMapSchema.safeParse({ ...map, weather: 'hail' }).success
        ).toBe(false);
    });
});

describe('battleMapSchema.terrain: складна місцевість і заслонення', () => {
    it('зберігає difficult/obscured/zoneId і concentrationOf/casterId', () => {
        const terrain = {
            '1:1': { kind: 'difficult' },
            '2:2': {
                kind: 'hazard',
                difficult: true,
                obscured: true,
                zoneId: 'z1',
                damage: {
                    dice: '1d6',
                    type: 'fire',
                    casterId: 'c',
                    concentrationOf: { casterId: 'c', castId: 'x' },
                },
            },
        };

        const parsed = battleMapSchema.parse({ ...map, terrain });

        expect(parsed.terrain).toEqual(terrain);
    });
});

describe('battleMapSchema: id зон і концентрації реальної довжини', () => {
    const uuid = '123e4567-e89b-12d3-a456-426614174000';

    const castId = `${uuid}:${uuid}@12#3`;

    const zoneId = `${castId}@12`;

    const tag = { casterId: uuid, castId };

    it('приймає zoneId, ключ spellZones і concentrationOf довші за 64', () => {
        expect(zoneId.length).toBeGreaterThan(64);

        const terrain = {
            '1:1': {
                kind: 'hazard',
                zoneId,
                damage: {
                    type: 'fire',
                    amount: 1,
                    spellId: uuid,
                    casterId: uuid,
                    concentrationOf: tag,
                },
            },
        };

        const spellZones = {
            [zoneId]: {
                casterId: uuid,
                spellId: uuid,
                spellName: 'Fog',
                dc: 13,
                side: 'enemies',
                triggers: {},
                untilRound: 15,
                concentrationOf: tag,
            },
        };

        expect(
            battleMapSchema.safeParse({ ...map, terrain, spellZones }).success
        ).toBe(true);
    });

    it('відхиляє безмежно довгі id', () => {
        expect(
            battleMapSchema.safeParse({
                ...map,
                terrain: { '1:1': { kind: 'hazard', zoneId: 'x'.repeat(201) } },
            }).success
        ).toBe(false);
    });
});

describe('battleMapSchema.motion', () => {
    it('keeps motion through parsing (setup patch must not strip it), accepts null, rejects bad values', () => {
        const parsed = battleMapSchema.parse({
            ...map,
            motion: { axis: 'y', speed: -2 },
        });

        expect(parsed.motion).toEqual({ axis: 'y', speed: -2 });
        expect(
            battleMapSchema.safeParse({ ...map, motion: null }).success
        ).toBe(true);
        expect(
            battleMapSchema.safeParse({
                ...map,
                motion: { axis: 'x', speed: 13 },
            }).success
        ).toBe(false);
    });
});

describe('battleMapSchema.walls / bars', () => {
    const ok = (extra: object) =>
        battleMapSchema.safeParse({ ...map, ...extra }).success;

    it('приймає коректні ребра', () => {
        expect(ok({ walls: ['0:0:e', '3:3:s'], bars: ['1:1:e'] })).toBe(true);
    });

    it('відхиляє сміття, вихід за межі, дублікати і перетин bars з walls', () => {
        expect(ok({ walls: ['a:b:e'] })).toBe(false);
        expect(ok({ walls: ['9:0:e'] })).toBe(false);
        expect(ok({ bars: ['0:9:s'] })).toBe(false);
        expect(ok({ walls: ['0:0:e', '0:0:e'] })).toBe(false);
        expect(ok({ walls: ['0:0:e'], bars: ['0:0:e'] })).toBe(false);
    });

    it('обмежує довжину списку', () => {
        expect(ok({ walls: Array(7201).fill('0:0:e') })).toBe(false);
    });
});

describe('mapUpdateSchema', () => {
    it('пропускає expectedVersion, який клієнт шле з кожною операцією', () => {
        expect(mapUpdateSchema.safeParse({ expectedVersion: 3 }).success).toBe(
            true
        );
        expect(mapUpdateSchema.safeParse({}).success).toBe(true);
    });
});

describe('battleMapSchema.doors', () => {
    const doorsMax = 500;

    it('приймає двері, відхиляє двері на стіні та понад ліміт', () => {
        const door = { '1:1:e': { open: false } };

        expect(battleMapSchema.safeParse({ ...map, doors: door }).success).toBe(
            true
        );
        expect(
            battleMapSchema.safeParse({ ...map, doors: door, walls: ['1:1:e'] })
                .success
        ).toBe(false);

        const many = Object.fromEntries(
            Array.from({ length: doorsMax + 1 }, (_, i) => [
                `${i % 9}:${Math.floor(i / 9)}:e`,
                { open: false },
            ])
        );

        expect(battleMapSchema.safeParse({ ...map, doors: many }).success).toBe(
            false
        );
    });
});

describe('battleMapSchema on hex grids', () => {
    const hex = { ...map, gridType: 'hex' as const };

    const issues = (m: object) => {
        const r = battleMapSchema.safeParse(m);

        return r.success ? [] : r.error.issues.map((i) => i.message);
    };

    it('accepts hex walls, bars and doors', () => {
        expect(
            battleMapSchema.safeParse({
                ...hex,
                walls: ['1:1:n'],
                bars: ['2:2:se'],
                doors: { '3:3:ne': { open: false } },
            }).success
        ).toBe(true);
    });

    it('rejects a square key on hex and a hex key on square', () => {
        expect(issues({ ...hex, walls: ['1:1:e'] })).toContain(
            'battleSetup.validation.badEdges'
        );
        expect(issues({ ...map, walls: ['1:1:ne'] })).toContain(
            'battleSetup.validation.badEdges'
        );
    });

    it('rejects a maze on hex', () => {
        expect(
            issues({ ...hex, maze: { walls: [], exit: null, difficulty: 'easy', teleports: [], fog: [], marks: {}, dark: false } })
        ).toContain('battleSetup.validation.hexSquareOnly');
    });

    it('rejects a hex edge whose neighbour is off the map', () => {
        expect(issues({ ...hex, walls: ['0:0:n'] })).toContain(
            'battleSetup.validation.badEdges'
        );
    });
});

describe('battleMapSchema look bounds', () => {
    it('reports the issue path under the schema root', () => {
        const paths = (m: object) =>
            battleMapSchema.safeParse({ ...map, ...m }).error?.issues.map((i) => i.path) ?? [];

        expect(paths({ lights: [{ x: 12, y: 3, radius: 3, color: '#ffffff', intensity: 1, flicker: 0 }] })).toContainEqual(['lights']);
        expect(paths({ look: { floor: 1, wall: 'stone', zones: [{ rect: { x: 8, y: 8, w: 4, h: 1 }, floor: 1 }] } })).toContainEqual(['look']);
    });

    const lamp = { x: 3, y: 3, radius: 3, color: '#ffffff', intensity: 1, flicker: 0 };

    const messages = (m: object) =>
        battleMapSchema.safeParse({ ...map, ...m }).error?.issues.map((i) => i.message) ?? [];

    it('accepts lamps and zones inside the map', () => {
        expect(messages({ lights: [lamp] })).toEqual([]);
    });

    it('rejects a lamp outside the map', () => {
        expect(messages({ lights: [{ ...lamp, x: 12 }] })).toContain(
            API_ERRORS.BATTLE_LOOK_OUTSIDE
        );
    });

    it('rejects a look zone and a look lamp outside the map', () => {
        const look = { floor: 1, wall: 'stone' };

        expect(
            messages({ look: { ...look, zones: [{ rect: { x: 8, y: 8, w: 4, h: 1 }, floor: 1 }] } })
        ).toContain(API_ERRORS.BATTLE_LOOK_OUTSIDE);
        expect(messages({ look: { ...look, lights: [{ ...lamp, y: 10 }] } })).toContain(
            API_ERRORS.BATTLE_LOOK_OUTSIDE
        );
    });
});

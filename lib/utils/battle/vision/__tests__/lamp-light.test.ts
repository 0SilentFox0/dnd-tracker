import { describe, expect, it } from 'vitest';

import { emittersFor } from '../light-sources';

import { ParticipantSide } from '@/lib/constants/battle';
import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import type { Condition } from '@/lib/utils/abilities/schema';
import {
    CLAWS,
    placed,
    testMap,
} from '@/lib/utils/battle/__tests__/fixtures/placed';
import { rollModeReasons } from '@/lib/utils/battle/attack/bonus';
import { seesFrightSource } from '@/lib/utils/battle/conditions/frightened';
import { partySightOf } from '@/lib/utils/battle/fog/party-sight';
import { canonicalEdge } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { modeSees } from '@/lib/utils/battle/modes/engine';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint, MapLight } from '@/types/battle/grid';

const lamp = (x: number, y: number, radius = 2): MapLight => ({
    x,
    y,
    radius,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
});

const dark = (extra: Partial<BattleMapConfig> = {}) =>
    testMap(12, 12, { ambientLight: 'darkness', ...extra });

const darkMaze = (walls: string[] = []): BattleMapConfig => ({
    ...mazeMap(
        {
            exit: { x: 11, y: 11 },
            walls,
            look: {
                floor: DEFAULT_ART.floor,
                wall: DEFAULT_ART.wall,
                lights: [lamp(5, 5)],
            },
        },
        12
    ),
    ambientLight: 'darkness',
});

const HERO: GridPoint = { x: 2, y: 5 };

const hero = placed('hero', { at: HERO, side: ParticipantSide.ALLY });

const foe = (at: GridPoint) => placed('foe', { at });

const reasons = (
    map: BattleMapConfig,
    attacker: BattleParticipant,
    target: BattleParticipant
) =>
    rollModeReasons(attacker, CLAWS, [attacker, target], {
        rules: DEFAULT_RULES,
        targetId: target.basicInfo.id,
        map,
    });

const facing = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, facing: 'e' },
});

describe('a lamp of the map lights for the rules too', () => {
    it('an enemy in its light is attacked without disadvantage, one outside with it', () => {
        const map = dark({ lights: [lamp(8, 5)] });

        expect(reasons(map, hero, foe({ x: 7, y: 5 })).disadvantage).toEqual(
            []
        );
        expect(
            reasons(map, hero, foe({ x: 5, y: 5 })).disadvantage
        ).toHaveLength(1);
    });

    it('whoever stands in it has no advantage of an attacker in the dark', () => {
        const map = dark({ lights: [lamp(2, 5)] });

        expect(reasons(map, hero, foe({ x: 7, y: 5 })).advantage).toEqual([]);
        expect(reasons(map, foe({ x: 7, y: 5 }), hero).advantage).toHaveLength(
            1
        );
    });

    it('its light does not go through a wall or into magical darkness', () => {
        const at = { x: 7, y: 5 };

        const walled = dark({
            lights: [lamp(8, 5, 1)],
            walls: [4, 5, 6].map((y) =>
                canonicalEdge('square', { x: 7, y }, 'e')
            ),
        });

        const cursed = dark({
            lights: [lamp(8, 5)],
            terrain: { '7:5': { kind: 'hazard', light: 'darkness' } },
        });

        expect(reasons(walled, hero, foe(at)).disadvantage).toHaveLength(1);
        expect(reasons(cursed, hero, foe(at)).disadvantage).toHaveLength(1);
    });

    it.each([
        ['an open map', dark({ lights: [lamp(8, 5)] })],
        [
            'a map with walls',
            dark({
                lights: [lamp(8, 5)],
                walls: [canonicalEdge('square', { x: 8, y: 5 }, 'e')],
            }),
        ],
        ['a maze', darkMaze()],
    ])('who is drawn from afar is who can be aimed at: %s', (_name, map) => {
        const viewer = facing(hero);

        const cells = Array.from({ length: 7 }, (_, i) =>
            [3, 4, 5, 6, 7].map((y) => ({ x: i + 5, y }))
        ).flat();

        const lit = cells.filter((c) => modeSees(map, viewer, foe(c), 5));

        expect(lit.length).toBeGreaterThan(2);
        expect(lit.length).toBeLessThan(cells.length);

        for (const c of lit)
            expect([c, reasons(map, viewer, foe(c)).disadvantage]).toEqual([
                c,
                [],
            ]);

        const unlit = cells.filter(
            (c) => reasons(map, viewer, foe(c)).disadvantage.length > 0
        );

        expect(unlit.length).toBeGreaterThan(5);
        for (const c of unlit)
            expect(modeSees(map, viewer, foe(c), 5)).toBe(false);
    });

    it('the source of a fright is seen in it', () => {
        const source = foe({ x: 7, y: 5 });

        expect(
            seesFrightSource(dark(), hero, source, undefined, { cellFeet: 5 })
        ).toBe(false);
        expect(
            seesFrightSource(
                dark({ lights: [lamp(8, 5)] }),
                hero,
                source,
                undefined,
                { cellFeet: 5 }
            )
        ).toBe(true);
    });

    it.each(['dim', 'darkness'] as const)(
        'a condition on the light reads it as dim: %s',
        (level) => {
            const condition: Condition = {
                type: 'inLight',
                who: 'self',
                level,
            };

            const map = dark({ lights: [lamp(2, 5)] });

            expect(
                evaluateCondition(condition, {
                    owner: hero,
                    event: null,
                    participants: [hero],
                    map,
                    rules: DEFAULT_RULES,
                    ...emittersFor(condition, [hero], map),
                })
            ).toBe(level === 'dim');
        }
    );
});

describe('an enemy lit by somebody the players do not see', () => {
    const torch = resolved({
        trigger: { event: 'passive' },
        effects: [{ kind: 'emitLight', bright: 10, dim: 0 }],
    });

    const map = dark({
        walls: [3, 4, 5, 6, 7].map((y) =>
            canonicalEdge('square', { x: 7, y }, 'e')
        ),
    });

    const carrier = placed('carrier', {
        at: { x: 8, y: 5 },
        abilities: [torch],
    });

    const of = (p: BattleParticipant, controlledBy: string) => ({
        ...p,
        basicInfo: { ...p.basicInfo, controlledBy },
    });

    const sightOf = (on: BattleMapConfig) =>
        partySightOf({ map: on, dmUserIds: null, cellFeet: 5 }, [
            of(hero, 'player'),
            of(foe({ x: 7, y: 5 }), 'dm'),
            of(carrier, 'dm'),
        ]);

    it('has no disadvantage on the client, which knows no carrier', () => {
        const target = foe({ x: 7, y: 5 });

        const seen = {
            ...target,
            battleData: { ...target.battleData, litUnseen: true },
        };

        expect(reasons(map, hero, target).disadvantage).toHaveLength(1);
        expect(reasons(map, hero, seen).disadvantage).toEqual([]);
    });

    it('a lamp that lights it too gives no sign of the carrier', () => {
        expect([...sightOf(map).litUnseenIds]).toEqual(['foe']);
        expect([
            ...sightOf({ ...map, lights: [lamp(6, 5, 1)] }).litUnseenIds,
        ]).toEqual([]);
    });
});

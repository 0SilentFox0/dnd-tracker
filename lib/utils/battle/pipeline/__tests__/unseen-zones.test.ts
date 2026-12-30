import { describe, expect, it } from 'vitest';

import { creature, DM, get, mutate, type State } from './helpers/secrets';

import { ParticipantSide } from '@/lib/constants/battle';
import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { mazeOf } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { zoneIdOf } from '@/lib/utils/battle/spell/zones/hazard';
import { UNSEEN_CASTER } from '@/lib/utils/battle/view/redaction/player-zones';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    SpellZoneRuntime,
    TerrainCell,
} from '@/types/battle/grid';

const ME = { userId: 'u-me' };

const SECRET = 7717;

const hero = creature('mira', 'u-me', 1);

const lich = creature('lich', DM, 18, { side: ParticipantSide.ENEMY });

const cells = ['17:2', '18:2', '19:2'];

const zone = (
    casterId: string,
    x = 18,
    extra: Partial<SpellZoneRuntime> = {}
): SpellZoneRuntime => ({
    casterId,
    spellId: 's',
    spellName: 'Spirit Guardians',
    side: 'enemies',
    dc: SECRET,
    centre: { x, y: 2 },
    offsets: [{ x: 1, y: 0 }],
    concentrationOf: { casterId, castId: 'cast' },
    triggers: {},
    ...extra,
});

const cell = (damaging: boolean): TerrainCell => ({
    kind: damaging ? 'hazard' : 'difficult',
    zoneId: 'z',
    ...(damaging
        ? {
              damage: {
                  dice: '3d8',
                  type: 'radiant',
                  casterId: 'lich',
                  concentrationOf: { casterId: 'lich', castId: 'cast' },
              },
          }
        : { difficult: true }),
});

type Light = 'vision' | 'darkness' | 'reveal' | 'none' | 'maze' | 'dark maze';

/** A wall from top to bottom between the fifth column and the sixth */
const WALL = Array.from({ length: 5 }, (_, y) => `4:${y}:e`);

const HIDING = ['vision', 'darkness', 'reveal', 'maze', 'dark maze'] as const;

const stateOf = (
    light: Light,
    damaging: boolean,
    ps: BattleParticipant[] = [hero, lich],
    z: SpellZoneRuntime = zone('lich'),
    at = cells
): State => ({
    ps,
    map: {
        cols: 20,
        rows: 5,
        background: null,
        opacity: 1,
        terrain: Object.fromEntries(at.map((k) => [k, cell(damaging)])),
        spellZones: { z },
        ...((light === 'darkness' || light === 'dark maze') && {
            ambientLight: 'darkness' as const,
        }),
        ...((light === 'maze' || light === 'dark maze') && {
            maze: mazeOf({ walls: WALL, dark: light === 'dark maze' }),
        }),
    },
    mapState: {
        removedEdges: [],
        doors: {},
        fog: {
            mode: light === 'vision' || light === 'reveal' ? light : 'off',
            revealed: [],
            visionRadius: 3,
        },
    },
});

const leaks = (map: BattleMapConfig | null | undefined) => {
    const z = map?.spellZones?.z;

    const damage = Object.values(map?.terrain ?? {}).map((c) => c.damage);

    return {
        dc: z?.dc,
        caster: z && z.casterId !== UNSEEN_CASTER ? z.casterId : undefined,
        centre: z?.centre,
        offsets: z?.offsets,
        concentrationOf: z?.concentrationOf,
        damageBy: damage.find((d) => d?.casterId || d?.concentrationOf),
    };
};

const NOTHING = {
    dc: undefined,
    caster: undefined,
    centre: undefined,
    offsets: undefined,
    concentrationOf: undefined,
    damageBy: undefined,
};

describe('the zone of a caster nobody sees', () => {
    it.each([
        ['vision, damaging', 'vision', true],
        ['vision, difficult ground', 'vision', false],
        ['darkness without fog, damaging', 'darkness', true],
        ['darkness without fog, difficult ground', 'darkness', false],
        ['reveal', 'reveal', true],
        ['maze, damaging', 'maze', true],
        ['maze, difficult ground', 'maze', false],
        ['dark maze, damaging', 'dark maze', true],
        ['dark maze, difficult ground', 'dark maze', false],
    ] as const)('GET (%s): no author, centre or DC', (_, light, damaging) => {
        const shown = get(stateOf(light, damaging), ME);

        expect(leaks(shown.map)).toEqual(NOTHING);
        expect(JSON.stringify(shown)).not.toContain(String(SECRET));
    });

    it.each([
        ['damaging', true, {}],
        ['difficult ground', false, {}],
        ['a barrier', false, { barrier: { blocks: 'both', who: 'all' } }],
        [
            'a barrier with no centre',
            false,
            {
                barrier: { blocks: 'both', who: 'all' },
                centre: undefined,
                offsets: undefined,
            },
        ],
    ] as const)(
        'nothing of a zone with no cell in sight is sent (%s)',
        (_, damaging, extra) => {
            for (const light of HIDING) {
                const state = stateOf(
                    light,
                    damaging,
                    [hero, lich],
                    zone('lich', 18, extra)
                );

                const shown = get(state, ME).map;

                expect(shown?.spellZones).toBeUndefined();
                expect(shown?.terrain).toBeUndefined();
                expect(JSON.stringify(shown)).not.toContain('lich');

                const before = stateOf(light, damaging, state.ps, undefined, [
                    '14:2',
                ]);

                const sent = mutate(before, state);

                for (const { scene } of [sent.frame, sent.answer('u-me')].map(
                    (m) => m as ClientBattleDelta
                )) {
                    const text = JSON.stringify(scene);

                    expect(text).not.toContain('lich');

                    for (const key of cells)
                        expect(
                            JSON.stringify(scene.terrain?.set ?? [])
                        ).not.toContain(key);
                }
            }
        }
    );

    it('of a zone half in sight only the seen cells are sent, without its author', () => {
        const state = stateOf('vision', false, [hero, lich], zone('lich'), [
            '3:2',
            ...cells,
        ]);

        const shown = get(state, ME).map;

        expect(Object.keys(shown?.terrain ?? {})).toEqual(['3:2']);
        expect(shown?.spellZones?.z).toEqual({
            casterId: UNSEEN_CASTER,
            casterSide: ParticipantSide.ENEMY,
            spellId: 's',
            spellName: 'Spirit Guardians',
            side: 'enemies',
            triggers: {},
        });
    });

    it.each(['maze', 'dark maze'] as const)(
        'of a zone half in sight only the seen cells are sent (%s)',
        (light) => {
            const state = stateOf(light, true, [hero, lich], zone('lich'), [
                '2:2',
                ...cells,
            ]);

            expect(Object.keys(get(state, ME).map?.terrain ?? {})).toEqual([
                '2:2',
            ]);
        }
    );

    it.each(HIDING)(
        'what a player keeps after the party walks away is what a new read says (%s)',
        (light) => {
            const near = creature('mira', 'u-me', 16);

            const before = stateOf(light, false, [near, lich]);

            const after = stateOf(light, false, [hero, lich]);

            const sent = mutate(before, {
                ...after,
                map: before.map,
                mapState: before.mapState,
            });

            const cached = sent.merged(ME, sent.answer('u-me'));

            if (cached === 'refetch') return;

            expect(cached.map?.terrain ?? {}).toEqual(
                sent.fresh(ME).map?.terrain ?? {}
            );
            expect(cached.map?.spellZones ?? {}).toEqual(
                sent.fresh(ME).map?.spellZones ?? {}
            );
            expect(cached.map?.terrain ?? {}).toEqual({});
        }
    );

    it('a cell of a zone without a record is cut and names nobody', () => {
        const state = stateOf('vision', false);

        state.map = {
            ...state.map,
            spellZones: undefined,
            terrain: {
                '3:2': { kind: 'hazard', zoneId: 'k', casterId: 'lich' },
                '18:2': { kind: 'hazard', zoneId: 'k', casterId: 'lich' },
            },
        };

        expect(get(state, ME).map?.terrain).toEqual({
            '3:2': { kind: 'hazard', zoneId: 'k' },
        });
    });

    it('a sensor of the hidden caster is not sent', () => {
        const state = stateOf('vision', false);

        state.map = {
            ...state.map,
            sensors: {
                eye: {
                    casterId: 'lich',
                    spellId: 'e',
                    spellName: 'Eye',
                    kind: 'sight',
                    anchor: { cell: { x: 18, y: 2 } },
                    radius: 3,
                    untilRound: 9,
                },
            },
        };

        expect(get(state, ME).map?.sensors).toBeUndefined();
    });

    it('a seen caster keeps the author and the centre, not the DC', () => {
        const shown = get(stateOf('none', true), ME).map;

        expect(shown?.spellZones?.z).toMatchObject({
            casterId: 'lich',
            centre: { x: 18, y: 2 },
        });
        expect(shown?.spellZones?.z?.dc).toBeUndefined();
    });

    it('the zone of a hero stays whole', () => {
        const own = zone('mira', 1);

        const shown = get(
            stateOf('vision', false, [hero, lich], own, ['1:2']),
            ME
        ).map;

        expect(shown?.spellZones?.z).toEqual(own);
    });

    it.each(['vision', 'darkness', 'none'] as const)(
        'delta and Pusher (%s): a zone that moves tells no more than a GET',
        (light) => {
            const before = stateOf(light, false);

            const after = stateOf(light, false, before.ps, zone('lich', 16), [
                '15:2',
                '16:2',
                '17:2',
            ]);

            const sent = mutate(before, after);

            for (const message of [sent.frame, sent.answer('u-me')]) {
                const text = JSON.stringify(message);

                expect(text).not.toContain(String(SECRET));

                if (light !== 'none') {
                    expect(text).not.toContain('"centre"');
                    expect(text).not.toContain('"casterId":"lich"');
                }
            }

            const cached = sent.merged(ME, sent.answer('u-me'));

            if (cached !== 'refetch')
                expect(cached?.map).toEqual(sent.fresh(ME).map);
        }
    );
});

describe('the key of a zone', () => {
    const spell = { id: 'fog' } as never;

    it.each([
        ['by the caster', undefined],
        ['by the cast', 'lich-7:fog@1#0'],
    ])('does not tell who cast it (%s)', (_, castKey) => {
        const key = zoneIdOf('lich-7', spell, 1, opaqueZoneKey, castKey);

        expect(key).not.toContain('lich-7');
        expect(key).toBe(zoneIdOf('lich-7', spell, 1, opaqueZoneKey, castKey));
        expect(key).not.toBe(zoneIdOf('lich-8', spell, 1, opaqueZoneKey));
        expect(key.endsWith('@1')).toBe(true);
    });
});

describe('DCs and hidden numbers of others on a participant', () => {
    const effect = {
        id: 'e',
        name: 'Aura',
        type: 'buff',
        duration: 3,
        appliedAt: { round: 1, timestamp: new Date(0).toISOString() },
        effects: [],
        anchoredZone: {
            casterId: 'lich',
            spellId: 's',
            spellName: 'Aura',
            dc: SECRET,
            radiusFeet: 10,
            side: 'enemies',
        },
        saveEnds: { ability: 'wisdom', dc: SECRET },
        escapeDc: SECRET,
        abilityEffects: [{ type: 'save', dc: SECRET }],
        exhaustionHpHalved: 90,
        maxHpReduced: 45,
    };

    const bearer = (p: BattleParticipant): BattleParticipant => ({
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [effect] as never,
            resolvedAbilities: [
                {
                    id: 'a',
                    key: 'a',
                    name: 'Breath',
                    trigger: { event: 'passive' },
                    effects: [{ type: 'damage', save: { dc: SECRET } }],
                    params: { saveDc: SECRET },
                },
            ] as never,
            position: { x: 3, y: 2 },
        },
    });

    it('an enemy tells none of them', () => {
        const shown = get(stateOf('none', false, [hero, bearer(lich)]), ME);

        const text = JSON.stringify(shown.initiativeOrder[1]);

        expect(text).not.toContain(String(SECRET));
        expect(text).not.toContain('maxHpReduced');
        expect(text).not.toContain('exhaustionHpHalved');
    });

    it('an aura on a bearer nobody sees is not told', () => {
        const unseen = {
            ...lich,
            battleData: {
                ...bearer(lich).battleData,
                position: { x: 18, y: 2 },
            },
        };

        const state = stateOf('vision', false, [hero, unseen]);

        const [, shown] = get(state, ME).initiativeOrder;

        expect(shown.battleData.position).toBeUndefined();
        expect(shown.battleData.activeEffects[0].anchoredZone).toBeUndefined();

        const lit = stateOf('none', false, [hero, unseen]);

        for (const [from, to] of [
            [state, lit],
            [lit, state],
        ]) {
            const sent = mutate(from, { ...to, ps: from.ps });

            const cached = sent.merged(ME, sent.answer('u-me'));

            if (cached !== 'refetch' && to === lit)
                expect(
                    cached.initiativeOrder[1].battleData.activeEffects
                ).toEqual(
                    sent.fresh(ME).initiativeOrder[1].battleData.activeEffects
                );
        }
    });

    it('an own hero keeps its numbers but the DCs of its effects', () => {
        const shown = get(stateOf('none', false, [bearer(hero), lich]), ME);

        const [mine] = shown.initiativeOrder[0].battleData.activeEffects;

        expect(mine.maxHpReduced).toBe(45);
        expect(mine.anchoredZone?.dc).toBeUndefined();
        expect(mine.escapeDc).toBe(0);
    });

    it('a charm carries no id of the DM', () => {
        const charmed = {
            ...hero,
            battleData: {
                ...hero.battleData,
                activeEffects: [
                    {
                        ...effect,
                        charmOrigin: { side: 'enemy', controlledBy: DM },
                    },
                ] as never,
            },
        };

        const state = stateOf('none', false, [charmed, lich]);

        expect(JSON.stringify(get(state, ME))).not.toContain(DM);

        const sent = mutate(stateOf('none', false), state);

        expect(JSON.stringify(sent.answer('u-me'))).not.toContain(DM);
        expect(JSON.stringify(sent.frame)).not.toContain(DM);
    });
});

import { describe, expect, it } from 'vitest';

import { creature, DM, get, mutate, type State } from './helpers/secrets';

import { ParticipantSide } from '@/lib/constants/battle';
import { UNSEEN_CASTER } from '@/lib/utils/battle/view/player-zones';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    SpellZoneRuntime,
    TerrainCell,
} from '@/types/battle-grid';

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

type Light = 'vision' | 'darkness' | 'reveal' | 'none';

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
        ...(light === 'darkness' && { ambientLight: 'darkness' as const }),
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
    ] as const)('GET (%s): no author, centre or DC', (_, light, damaging) => {
        const shown = get(stateOf(light, damaging), ME);

        expect(leaks(shown.map)).toEqual(NOTHING);
        expect(JSON.stringify(shown)).not.toContain(String(SECRET));
    });

    it('keeps the shape of what moves and sight need', () => {
        const shown = get(stateOf('vision', false), ME).map;

        expect(Object.keys(shown?.terrain ?? {})).toEqual(cells);
        expect(shown?.spellZones?.z).toMatchObject({
            spellName: 'Spirit Guardians',
            casterId: UNSEEN_CASTER,
            casterSide: ParticipantSide.ENEMY,
        });
    });

    it('damaging cells the party does not see go in the dark as under fog', () => {
        const shown = get(stateOf('darkness', true), ME).map;

        expect(shown?.spellZones).toBeUndefined();
        expect(shown?.terrain).toBeUndefined();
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

            const after = stateOf(
                light,
                false,
                before.ps,
                zone('lich', 16),
                ['15:2', '16:2', '17:2']
            );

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

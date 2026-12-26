import { describe, expect, it } from 'vitest';

import { removeEffects } from '../query';

import {
    CombatStatus,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import {
    applyAuraZone,
    areaAuras,
    zoneEffectId,
} from '@/lib/utils/abilities/engine/effects/area-aura';
import { restoreCharm } from '@/lib/utils/abilities/engine/effects/charm';
import { syncMapAuras } from '@/lib/utils/abilities/engine/effects/map-auras';
import { applySpellTimedEffect } from '@/lib/utils/abilities/engine/effects/opposing-spells';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { countDownRoundEffects } from '@/lib/utils/battle/turn/effects';
import { finishTurnEffects } from '@/lib/utils/battle/turn/end/end-turn-cleanup';
import { processTurnStart as processStartOfTurn } from '@/lib/utils/battle/turn/start/enter-source-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { withoutMarker } from '@/systems/wfrp/rules/combat/maneuvers/trade-markers';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const fear = resolved(
    {
        trigger: { event: 'passive' },
        effects: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat: -2,
                target: 'nearbyEnemies',
            },
        ],
    },
    { id: 'fear' }
);

const auraOwner = makeParticipant({
    id: 'n',
    side: ParticipantSide.ENEMY,
    abilities: [fear],
});

const [aura] = areaAuras(auraOwner);

const speed = (flat: number) => [
    { kind: 'modifyStat' as const, stat: 'speed' as const, flat },
];

const ORIGIN = { side: ParticipantSide.ENEMY, controlledBy: 'dm' };

const bearer = (effects: ActiveEffect[]): BattleParticipant => {
    const p = makeParticipant({ id: 'p', side: ParticipantSide.ALLY });

    return { ...p, battleData: { ...p.battleData, activeEffects: effects } };
};

const turnStart = (p: BattleParticipant) =>
    processStartOfTurn(p, 2, [p], () => 0.5, null, DEFAULT_RULES);

interface Path {
    path: string;
    anchor: Partial<ActiveEffect>;
    end: (p: BattleParticipant) => BattleParticipant;
}

const PATHS: Path[] = [
    {
        path: 'removeEffects',
        anchor: {},
        end: (p) => removeEffects(p, (e) => e.name === 'anchor').participant,
    },
    {
        path: 'countdown at turn start',
        anchor: { countdownAtTurnStart: true, duration: 1 },
        end: (p) => turnStart(p).participant,
    },
    {
        path: 'end of turn',
        anchor: { armed: true, duration: 1 },
        end: (p) => finishTurnEffects(p).participant,
    },
    {
        path: 'round countdown',
        anchor: { abilityEffects: speed(-5), duration: 1 },
        end: countDownRoundEffects,
    },
    {
        path: 'leaving a map aura',
        anchor: { permanent: true, zone: { ownerId: 'n', key: 'k' } },
        end: (p) =>
            syncMapAuras(
                [
                    {
                        ...auraOwner,
                        combatStats: {
                            ...auraOwner.combatStats,
                            status: CombatStatus.DEAD,
                        },
                    },
                    p,
                ],
                testMap()
            )[1],
    },
    {
        path: 'aura zone re-chosen without the bearer',
        anchor: { id: zoneEffectId('n', aura.id), permanent: true },
        end: (p) => applyAuraZone([auraOwner, p], auraOwner, aura, [], 2)[1],
    },
    {
        path: 'opposing spell',
        anchor: { abilityKey: 'spell:slow#0', abilityEffects: speed(-5) },
        end: (p) =>
            applySpellTimedEffect(
                p,
                {
                    timedKey: 'spell:haste#0',
                    name: 'haste',
                    type: 'buff',
                    rounds: 3,
                    stackable: false,
                    abilityEffects: speed(5),
                },
                1
            ).participant,
    },
    {
        path: 'wfrp marker',
        anchor: { effects: [{ type: 'inFighting', value: 1 }] },
        end: (p) => withoutMarker(p, 'inFighting'),
    },
];

const names = (p: BattleParticipant) =>
    p.battleData.activeEffects.map((e) => e.name);

describe.each(PATHS)('an effect ended by: $path', ({ anchor, end }) => {
    const ended = makeEffect('anchor', anchor);

    const linked = (over: Partial<ActiveEffect> = {}) =>
        makeEffect('linked', { duration: 50, linkedTo: ended.id, ...over });

    it('goes alone, the others stay in order', () => {
        const out = end(
            bearer([
                makeEffect('before', { duration: 50 }),
                ended,
                makeEffect('after', { duration: 50 }),
            ])
        );

        expect(names(out).slice(0, 2)).toEqual(['before', 'after']);
        expect(names(out)).not.toContain('anchor');
    });

    it('takes the effects linked to it', () => {
        expect(names(end(bearer([ended, linked()])))).not.toContain('linked');
    });

    it('gives max HP back, its own and of the linked ones', () => {
        const out = end(
            bearer([
                { ...ended, maxHpReduced: 5 },
                linked({ exhaustionHpHalved: 3 }),
            ])
        );

        expect(out.combatStats.maxHp).toBe(28);
    });

    it('returns a charmed bearer to its side', () => {
        const out = end(
            bearer([
                ended,
                linked({ charmOrigin: ORIGIN, effects: [{ type: 'charm', value: 1 }] }),
            ])
        );

        expect(out.basicInfo).toMatchObject(ORIGIN);
        expect(out.battleData.charmReturn).toBeUndefined();
    });

    it('re-derives the exhaustion that is left', () => {
        const exhaustion = (value: number): Partial<ActiveEffect> => ({
            type: 'condition',
            exhaustionVariant: '2024',
            effects: [{ type: 'exhaustion', value }],
        });

        const out = end(
            bearer([
                makeEffect('tired', {
                    ...exhaustion(1),
                    duration: 50,
                    abilityEffects: speed(-15),
                }),
                ended,
                linked(exhaustion(2)),
            ])
        );

        expect(
            out.battleData.activeEffects.find((e) => e.name === 'tired')
                ?.abilityEffects
        ).toContainEqual({ kind: 'modifyStat', stat: 'speed', flat: -5 });
    });
});

describe('a charm that ends directly', () => {
    const charm = (over: Partial<ActiveEffect> = {}) =>
        makeEffect('charm', {
            type: 'condition',
            effects: [{ type: 'charm', value: 1 }],
            charmOrigin: ORIGIN,
            ...over,
        });

    it.each<[string, Partial<ActiveEffect>, Path['end']]>([
        [
            'removeEffects',
            {},
            (p) => removeEffects(p, (e) => e.name === 'charm').participant,
        ],
        [
            'turn start',
            { countdownAtTurnStart: true, duration: 1 },
            (p) => turnStart(p).participant,
        ],
        [
            'turn end',
            { armed: true, duration: 1 },
            (p) => finishTurnEffects(p).participant,
        ],
        ['restoreCharm', {}, restoreCharm],
    ])('returns the side: %s', (_name, over, end) => {
        const out = end(bearer([charm(over)]));

        expect(out.basicInfo).toMatchObject(ORIGIN);
        expect(out.battleData.activeEffects).toEqual([]);
    });

    it('restoreCharm takes the effects linked to the charm and their max HP', () => {
        const out = restoreCharm(
            bearer([
                charm(),
                makeEffect('linked', { linkedTo: 'charm', maxHpReduced: 5 }),
                makeEffect('other'),
            ])
        );

        expect(names(out)).toEqual(['other']);
        expect(out.combatStats.maxHp).toBe(25);
    });

    it('restoreCharm prefers the return saved in an older snapshot', () => {
        const p = bearer([]);

        const out = restoreCharm({
            ...p,
            battleData: { ...p.battleData, charmReturn: ORIGIN },
        });

        expect(out.basicInfo).toMatchObject(ORIGIN);
        expect(out.battleData.charmReturn).toBeUndefined();
    });

    it('restoreCharm leaves everyone else alone', () => {
        const p = bearer([makeEffect('other')]);

        expect(restoreCharm(p)).toBe(p);
    });
});

describe('removeEffects with `keep`', () => {
    it('spares a linked effect together with the max HP it holds', () => {
        const { participant, removed } = removeEffects(
            bearer([
                makeEffect('anchor', { maxHpReduced: 3 }),
                makeEffect('linked', { linkedTo: 'anchor', maxHpReduced: 5 }),
            ]),
            (e) => e.id === 'anchor',
            (e) => e.id === 'linked'
        );

        expect(names(participant)).toEqual(['linked']);
        expect(removed.map((e) => e.id)).toEqual(['anchor']);
        expect(participant.combatStats.maxHp).toBe(23);
    });
});

describe('raising the dead', () => {
    it('strips the corpse with its max HP back before the HP share is taken', () => {
        const effect: Effect = {
            kind: 'raiseDead',
            hpPercent: 50,
            target: 'eventTarget',
        };

        const corpse = bearer([makeEffect('cut', { maxHpReduced: 10 })]);

        const { participants } = applyEffect({
            participants: [
                makeParticipant({ id: 'o' }),
                {
                    ...corpse,
                    basicInfo: {
                        ...corpse.basicInfo,
                        sourceType: ParticipantSourceType.UNIT,
                    },
                    combatStats: {
                        ...corpse.combatStats,
                        maxHp: 10,
                        currentHp: 0,
                        status: CombatStatus.DEAD,
                    },
                },
            ],
            ability: resolved({
                trigger: { event: 'action' },
                effects: [effect],
            }),
            effectIndex: 0,
            ownerId: 'o',
            effect,
            targetIds: ['p'],
            event: { type: 'action', actorId: 'o', abilityKey: 'k' },
            ctx: { round: 1, rng: () => 0.5, rules: DEFAULT_RULES },
        });

        expect(participants[1].battleData.activeEffects).toEqual([]);
        expect(participants[1].combatStats).toMatchObject({
            maxHp: 20,
            currentHp: 10,
            status: CombatStatus.ACTIVE,
        });
    });
});

describe('bookkeeping is not a removal', () => {
    const held = { maxHpReduced: 5, duration: 3 };

    it.each<[string, Partial<ActiveEffect>, Path['end']]>([
        [
            'turn start',
            { countdownAtTurnStart: true },
            (p) => turnStart(p).participant,
        ],
        ['turn end', { armed: true }, (p) => finishTurnEffects(p).participant],
        ['round', { abilityEffects: speed(-5) }, countDownRoundEffects],
    ])('a tick keeps max HP and linked effects: %s', (_name, over, end) => {
        const out = end(
            bearer([
                makeEffect('anchor', { ...held, ...over }),
                makeEffect('linked', { duration: 50, linkedTo: 'anchor' }),
            ])
        );

        expect(names(out)).toEqual(['anchor', 'linked']);
        expect(out.battleData.activeEffects[0].duration).toBe(2);
        expect(out.combatStats.maxHp).toBe(20);
    });

    it('re-choosing a bearer already in the aura swaps the instance only', () => {
        const id = zoneEffectId('n', aura.id);

        const out = applyAuraZone(
            [
                auraOwner,
                bearer([
                    makeEffect(id, { maxHpReduced: 5 }),
                    makeEffect('linked', { linkedTo: id }),
                ]),
            ],
            auraOwner,
            aura,
            ['p'],
            2
        );

        expect(out[1].battleData.activeEffects.map((e) => e.id)).toEqual([
            'linked',
            id,
        ]);
        expect(out[1].battleData.activeEffects[1].appliedAt.round).toBe(2);
        expect(out[1].combatStats.maxHp).toBe(20);
        expect(out[0].battleData.auraZones).toEqual({ [aura.id]: 2 });
    });

    it('turn start counts down before arming and names only what ran out itself', () => {
        const out = turnStart(
            bearer([
                makeEffect('gone', { countdownAtTurnStart: true, duration: 1 }),
                makeEffect('linked', { duration: 50, linkedTo: 'gone' }),
                makeEffect('counted', { countdownAtTurnStart: true, duration: 2 }),
                makeEffect('plain'),
            ])
        );

        expect(out.expiredEffects).toEqual(['gone']);
        expect(
            out.participant.battleData.activeEffects.map((e) => [
                e.id,
                e.duration,
                e.armed,
            ])
        ).toEqual([
            ['counted', 1, undefined],
            ['plain', 2, true],
        ]);
    });

    it('an ended effect gives max HP back even when a twin with the same id stays', () => {
        const out = finishTurnEffects(
            bearer([
                makeEffect('cut', { armed: true, duration: 1, maxHpReduced: 5 }),
                makeEffect('cut', { armed: true, duration: 3, maxHpReduced: 4 }),
            ])
        );

        expect(out.participant.combatStats.maxHp).toBe(25);
        expect(out.participant.battleData.activeEffects).toHaveLength(1);
        expect(out.expired).toEqual(['cut']);
    });

    it('turn end derives exhaustion a custom condition brought in', () => {
        const out = finishTurnEffects(
            bearer([
                makeEffect('weary', {
                    type: 'condition',
                    duration: 50,
                    exhaustionVariant: '2024',
                    effects: [{ type: 'exhaustion', value: 1 }],
                }),
            ])
        ).participant;

        expect(out.battleData.activeEffects[0].abilityEffects).toHaveLength(3);
    });
});

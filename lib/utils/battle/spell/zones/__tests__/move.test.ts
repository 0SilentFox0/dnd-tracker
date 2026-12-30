import { describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide } from '@/lib/constants/battle';
import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { spellZoneHazard } from '@/lib/utils/battle/spell/zones/hazard';
import { moveZone } from '@/lib/utils/battle/spell/zones/move';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellZone } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellZoneRuntime,
} from '@/types/battle/grid';

const blank: BattleMapConfig = {
    cols: 20,
    rows: 20,
    background: null,
    opacity: 0.3,
};

const mage = (): BattleParticipant => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: { ...base.basicInfo, id: 'mage' },
        battleData: { ...base.battleData, position: { x: 0, y: 0 } },
    };
};

const foeAt = (position: GridPoint): BattleParticipant => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: {
            ...base.basicInfo,
            id: 'foe',
            side: ParticipantSide.ENEMY,
        },
        battleData: { ...base.battleData, position },
        combatStats: { ...base.combatStats, currentHp: 50, maxHp: 50 },
    };
};

const spell = (zone: SpellZone): CastableSpell => ({
    id: 'z',
    name: 'Zone',
    level: 3,
    groupId: null,
    definition: {
        dice: 0,
        cost: 'action',
        targeting: {
            kind: 'template',
            shape: 'circle',
            size: 20,
            side: 'enemy',
            maxTargets: 20,
            zone,
        },
        resolution: { kind: 'auto' },
        effects: [],
        raceModifiers: [],
    },
});

const cells = (x0: number, y0: number) =>
    Array.from(
        { length: 9 },
        (_, i) => `${x0 + (i % 3)}:${y0 + Math.floor(i / 3)}`
    );

const zone: SpellZone = {
    rounds: 5,
    move: { feet: 30, by: 'bonusAction' },
    onEnter: {
        effects: [{ kind: 'dealDamage', amount: 4, damageType: 'fire' }],
    },
};

const map = spellZoneHazard({
    zoneKey: opaqueZoneKey,
    map: blank,
    spell: spell(zone),
    cells: cells(3, 3),
    round: 1,
    casterId: 'mage',
    caster: mage(),
    dc: 12,
    centre: { x: 4, y: 4 },
}) as BattleMapConfig;

const zoneId = Object.keys(map.spellZones ?? {})[0];

const base = {
    map,
    participants: [mage(), foeAt({ x: 10, y: 4 })],
    zoneId,
    actorId: 'mage',
    correction: false,
    onTurn: true,
    to: { x: 10, y: 4 },
    round: 1,
    rng: () => 0.5,
    rules: DEFAULT_RULES,
};

const hp = (ps: BattleParticipant[]) =>
    ps.find((p) => p.basicInfo.id === 'foe')?.combatStats.currentHp;

describe('moveZone', () => {
    it('moves the zone, spends the bonus action and hits the newly covered', () => {
        const out = moveZone(base);

        if (!out.ok) throw new Error(out.error);

        expect(out.map.spellZones?.[zoneId].centre).toEqual({ x: 10, y: 4 });
        expect(out.map.terrain?.['10:4']?.zoneId).toBe(zoneId);
        expect(out.participants[0].actionFlags.hasUsedBonusAction).toBe(true);
        expect(hp(out.participants)).toBe(46);
    });

    it('rejects a zone without centre or offsets and an incapacitated caster', () => {
        const { centre: _c, ...bare } = map.spellZones?.[
            zoneId
        ] as SpellZoneRuntime;

        expect(
            moveZone({
                ...base,
                map: { ...map, spellZones: { [zoneId]: bare } },
            })
        ).toEqual({ ok: false, error: API_ERRORS.ZONE_MOVE_NOT_MOVABLE });

        const down = mage();

        expect(
            moveZone({
                ...base,
                participants: [
                    {
                        ...down,
                        combatStats: { ...down.combatStats, status: 'dead' },
                    },
                ],
            })
        ).toEqual({ ok: false, error: API_ERRORS.ZONE_MOVE_NO_ACTION });
    });

    it('a second move the same turn fails', () => {
        const first = moveZone(base);

        if (!first.ok) throw new Error(first.error);

        const again = moveZone({
            ...base,
            map: first.map,
            participants: first.participants,
            to: { x: 12, y: 4 },
        });

        expect(again).toEqual({
            ok: false,
            error: API_ERRORS.ZONE_MOVE_NO_ACTION,
        });
    });

    it('rejects a non-caster, a stranger off turn and a missing zone', () => {
        expect(moveZone({ ...base, actorId: 'foe' })).toEqual({
            ok: false,
            error: API_ERRORS.FORBIDDEN,
        });
        expect(moveZone({ ...base, onTurn: false })).toMatchObject({
            ok: false,
        });
        expect(moveZone({ ...base, zoneId: 'nope' })).toEqual({
            ok: false,
            error: API_ERRORS.ZONE_MOVE_NO_ZONE,
        });
        expect(
            moveZone({ ...base, correction: true, onTurn: false, actorId: 'x' })
        ).toMatchObject({
            ok: false,
            error: API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE,
        });
    });

    it('rejects too far and off-map targets', () => {
        expect(moveZone({ ...base, to: { x: 18, y: 4 } })).toEqual({
            ok: false,
            error: API_ERRORS.ZONE_MOVE_TOO_FAR,
        });
        expect(moveZone({ ...base, to: { x: 25, y: 4 } })).toEqual({
            ok: false,
            error: API_ERRORS.ZONE_MOVE_OFF_MAP,
        });
    });

    it('does not hit a participant already hit this round', () => {
        const first = moveZone(base);

        if (!first.ok) throw new Error(first.error);

        const reset = first.participants.map((p) =>
            p.basicInfo.id === 'mage'
                ? {
                      ...p,
                      actionFlags: {
                          ...p.actionFlags,
                          hasUsedBonusAction: false,
                      },
                  }
                : p
        );

        const back = moveZone({
            ...base,
            map: first.map,
            participants: reset,
            to: { x: 4, y: 4 },
        });

        const there = moveZone({
            ...base,
            map: (back as { map: BattleMapConfig }).map,
            participants: (
                back as { participants: BattleParticipant[] }
            ).participants.map((p) =>
                p.basicInfo.id === 'mage'
                    ? {
                          ...p,
                          actionFlags: {
                              ...p.actionFlags,
                              hasUsedBonusAction: false,
                          },
                      }
                    : p
            ),
            to: { x: 10, y: 4 },
        });

        if (!there.ok) throw new Error(there.error);

        expect(hp(there.participants)).toBe(46);
    });

    it('refuses a drift zone', () => {
        const drift = {
            ...map,
            spellZones: {
                [zoneId]: {
                    ...(map.spellZones as Record<string, SpellZoneRuntime>)[
                        zoneId
                    ],
                    move: { feet: 10, by: 'drift' as const },
                },
            },
        };

        expect(moveZone({ ...base, map: drift })).toEqual({
            ok: false,
            error: API_ERRORS.ZONE_MOVE_NOT_MOVABLE,
        });
    });
});

describe('moveZone free', () => {
    const freeMap = (): BattleMapConfig => ({
        ...map,
        spellZones: {
            [zoneId]: {
                ...(map.spellZones as Record<string, SpellZoneRuntime>)[zoneId],
                move: { feet: 30, by: 'free' as const },
            },
        },
    });

    it('moves without spending an action and once per round', () => {
        const first = moveZone({ ...base, map: freeMap() });

        if (!first.ok) throw new Error(first.error);

        expect(first.participants[0].actionFlags.hasUsedAction).toBe(false);
        expect(first.participants[0].actionFlags.hasUsedBonusAction).toBe(
            false
        );

        const again = moveZone({
            ...base,
            map: first.map,
            participants: first.participants,
            to: { x: 12, y: 4 },
        });

        expect(again).toEqual({
            ok: false,
            error: API_ERRORS.ZONE_MOVE_NO_ACTION,
        });

        const next = moveZone({
            ...base,
            map: first.map,
            participants: first.participants,
            to: { x: 12, y: 4 },
            round: 2,
        });

        expect(next.ok).toBe(true);
    });

    it("a DM move by someone else leaves the caster's free move unspent", () => {
        const dm = moveZone({
            ...base,
            map: freeMap(),
            correction: true,
            actorId: 'foe',
        });

        if (!dm.ok) throw new Error(dm.error);

        expect(dm.map.spellZones?.[zoneId].movedRound).toBeUndefined();
    });
});

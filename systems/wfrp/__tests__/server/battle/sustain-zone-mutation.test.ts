import { describe, expect, it } from 'vitest';

import {
    context,
    goblin,
    hero,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import {
    sustainedMap,
    sustainZoneMutation,
    sustainZoneSchema,
} from '@/systems/wfrp/server/battle/sustain-zone-mutation';
import type { BattleMapConfig } from '@/types/battle-grid';

const CANON_RULES = { ...WFRP_RULES, edition: { preset: 'canon5e' } } as typeof WFRP_RULES;

const zone = (over: Record<string, unknown> = {}) => ({
    casterId: 'hero',
    spellId: 's',
    spellName: 'Cleansing Burn',
    side: 'all' as const,
    triggers: {},
    sustainable: true as const,
    untilRound: 2,
    ...over,
});

const map = (zoneOver: Record<string, unknown> = {}) =>
    ({
        width: 10,
        height: 10,
        terrain: {
            '1,1': { kind: 'hazard', zoneId: 'z1', untilRound: 2 },
            '2,1': { kind: 'hazard', zoneId: 'z1', untilRound: 2 },
            '5,5': { kind: 'hazard', zoneId: 'z2', untilRound: 2 },
        },
        spellZones: { z1: zone(zoneOver), z2: zone({ sustainable: undefined }) },
    }) as unknown as BattleMapConfig;

const ctx = (m: BattleMapConfig | null = map()) =>
    context({
        scene: { ...context().scene, round: 2 },
        meta: { ...context().meta, rules: CANON_RULES, map: m },
    });

const body = (over: Record<string, unknown> = {}) => ({
    participantId: 'hero',
    zoneId: 'z1',
    roll: 1,
    ...over,
});

describe('sustainZoneMutation edition', () => {
    it('refuses outside the canon magic model', () => {
        expect(() =>
            sustainZoneMutation(
                context({ meta: { ...context().meta, rules: WFRP_RULES, map: map() } }),
                body()
            )
        ).toThrow(WFRP_ERRORS.MOMENTUM_UNSUPPORTED);
    });
});

describe('sustainedMap', () => {
    it('extends the zone and its cells to the next round on success', () => {
        const next = sustainedMap(map(), 'z1', true, 2);

        expect(next.terrain?.['1,1'].untilRound).toBe(3);
        expect(next.spellZones?.z1.untilRound).toBe(3);
        expect(next.terrain?.['5,5'].untilRound).toBe(2);
    });

    it('never shortens a zone that already outlasts the extension', () => {
        const next = sustainedMap(map({ untilRound: 9 }), 'z1', true, 2);

        expect(next.spellZones?.z1.untilRound).toBe(9);
    });

    it('removes the zone and only its cells on failure', () => {
        const next = sustainedMap(map(), 'z1', false, 2);

        expect(next.spellZones?.z1).toBeUndefined();
        expect(next.terrain?.['1,1']).toBeUndefined();
        expect(next.terrain?.['5,5']).toBeDefined();
    });
});

describe('sustainZoneMutation', () => {
    it('accepts a body with a server roll', () => {
        expect(
            sustainZoneSchema.safeParse({
                participantId: 'hero',
                zoneId: 'z1',
                serverRoll: true,
            }).success
        ).toBe(true);
    });

    it('spends the action and extends the zone on a successful test', () => {
        const out = sustainZoneMutation(ctx(), body());

        const actor = out.participants.find((p) => p.basicInfo.id === 'hero')!;

        expect(actor.actionFlags.hasUsedAction).toBe(true);
        expect(out.scene?.map?.spellZones?.z1.untilRound).toBe(3);
    });

    it('drops the zone on a failed test', () => {
        const out = sustainZoneMutation(ctx(), body({ roll: 100 }));

        expect(out.scene?.map?.spellZones?.z1).toBeUndefined();
    });

    it('rejects a zone the actor does not own, a non-sustainable one and a missing one', () => {
        expect(() =>
            sustainZoneMutation(ctx(map({ casterId: 'gob' })), body())
        ).toThrow(WFRP_ERRORS.SUSTAIN_NO_ZONE);
        expect(() =>
            sustainZoneMutation(ctx(), body({ zoneId: 'z2' }))
        ).toThrow(WFRP_ERRORS.SUSTAIN_NO_ZONE);
        expect(() =>
            sustainZoneMutation(ctx(), body({ zoneId: 'nope' }))
        ).toThrow(WFRP_ERRORS.SUSTAIN_NO_ZONE);
    });

    it('refuses when the action is already spent', () => {
        const spent = {
            ...hero,
            actionFlags: { ...hero.actionFlags, hasUsedAction: true },
        };

        expect(() =>
            sustainZoneMutation(
                { ...ctx(), participants: [spent, goblin] },
                body()
            )
        ).toThrow();
    });
});

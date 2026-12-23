import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    joinParticipant,
    splitParticipant,
} from '@/lib/utils/battle/store/split-participant';
import { hashJson } from '@/lib/utils/battle/store/stable-json';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    legacyCapShape,
    moraleCapOf,
    moraleCapPart,
    redactMoraleSlot,
    upgradeLegacyCap,
} from '@/systems/morale/rules/cap';
import { MORALE } from '@/systems/morale/rules/participant-ext';
import type { BattleParticipant } from '@/types/battle';

const place = { orderIndex: 0, isPending: false };

const build = (rules: typeof DEFAULT_RULES) =>
    moraleCapPart(createMockParticipant(), { row: {}, rules, refs: {} });

const withLegacy = (section: 'abilities' | 'combatStats', cap: number) => {
    const stored = splitParticipant(createMockParticipant(), place);

    const snapshot = {
        ...stored.snapshot,
        [section]: {
            ...(stored.snapshot[section] as object),
            moraleCap: cap,
        },
    };

    return { ...stored, snapshot, snapshotHash: hashJson(snapshot) };
};

const legacyIn = (
    p: BattleParticipant,
    section: 'abilities' | 'combatStats',
    cap: number
): BattleParticipant =>
    ({
        ...p,
        [section]: { ...p[section], moraleCap: cap },
    }) as BattleParticipant;

describe('moraleCapOf', () => {
    it('module enabled: the cap from the rules, stored in ext.morale.cap', () => {
        const p = build({
            ...DEFAULT_RULES,
            morale: { enabled: true, cap: 2 },
        });

        expect(moraleCapOf(p)).toBe(2);
        expect(p.battleData.system).toEqual({
            key: 'd20',
            data: { ext: { morale: { cap: 2 } } },
        });
        expect('moraleCap' in p.combatStats).toBe(false);
    });

    it('morale disabled in the rules: 0', () =>
        expect(
            moraleCapOf(
                build({ ...DEFAULT_RULES, morale: { enabled: false, cap: 2 } })
            )
        ).toBe(0));

    it('legacy snapshot with combatStats.moraleCap and no ext', () => {
        const p = createMockParticipant();

        const legacy = legacyIn(p, 'combatStats', 1);

        expect(moraleCapOf(legacy)).toBe(1);
    });

    it('legacy snapshot with abilities.moraleCap and no ext', () => {
        const p = createMockParticipant();

        expect(moraleCapOf(legacyIn(p, 'abilities', 1))).toBe(1);
    });

    it('nothing stored: 3; ext wins over legacy fields', () => {
        const p = createMockParticipant();

        expect(moraleCapOf(p)).toBe(3);
        expect(
            moraleCapOf(MORALE.with(legacyIn(p, 'combatStats', 1), { cap: 2 }))
        ).toBe(2);
    });
});

describe('active battle started before the deploy (legacy snapshot shapes)', () => {
    it.each(['abilities', 'combatStats'] as const)(
        '%s.moraleCap survives join and re-split with an unchanged snapshot',
        (section) => {
            const legacy = withLegacy(section, 1);

            const joined = joinParticipant(legacy, 'b1');

            expect(moraleCapOf(joined)).toBe(1);

            const again = splitParticipant(joined, place);

            expect(again.snapshot).toEqual(legacy.snapshot);
            expect(again.snapshotHash).toBe(legacy.snapshotHash);
            expect(moraleCapOf(joinParticipant(again, 'b1'))).toBe(1);
        }
    );

    it('the upgrade hook writes ext.morale.cap from the snapshot and leaves the snapshot alone', () => {
        const legacy = withLegacy('combatStats', 1);

        const joined = joinParticipant(legacy, 'b1');

        const upgraded = upgradeLegacyCap(joined.battleData, legacy.snapshot);

        expect(MORALE.of({ ...joined, battleData: upgraded })).toEqual({
            cap: 1,
        });

        const stored = splitParticipant(
            { ...joined, battleData: upgraded },
            place
        );

        expect(stored.state.system).toEqual({
            key: 'd20',
            data: { ext: { morale: { cap: 1 } } },
        });
        expect(stored.snapshot).toEqual(legacy.snapshot);
        expect(moraleCapOf(joinParticipant(stored, 'b1'))).toBe(1);
    });

    it('upgrade is a no-op with ext present or without a legacy cap', () => {
        const p = MORALE.with(createMockParticipant(), { cap: 2 });

        expect(
            upgradeLegacyCap(p.battleData, { combatStats: { moraleCap: 1 } })
        ).toBe(p.battleData);

        const bare = createMockParticipant();

        expect(upgradeLegacyCap(bare.battleData, { combatStats: {} })).toBe(
            bare.battleData
        );
    });

    it('upgrade leaves a foreign system slot alone', () => {
        const p = createMockParticipant();

        const foreign = {
            ...p.battleData,
            system: { key: 'wfrp', data: { sin: 1 } },
        };

        expect(
            upgradeLegacyCap(foreign, { combatStats: { moraleCap: 0 } })
        ).toBe(foreign);
    });
});

describe('redactMoraleSlot', () => {
    const open = {
        key: 'd20',
        data: { ext: { morale: { cap: 2, secret: 1 }, lair: {} } },
    };

    it('gives back only the cap from the full slot', () => {
        expect(
            redactMoraleSlot({ key: 'd20', data: { a: 1 } }, 'battle', open)
        ).toEqual({ key: 'd20', data: { a: 1, ext: { morale: { cap: 2 } } } });
    });

    it('leaves the slot alone without a cap or under another key', () => {
        const bare = { key: 'd20', data: {} };

        const foreign = { key: 'wfrp', data: { sin: 1 } };

        expect(redactMoraleSlot(bare, 'battle', bare)).toBe(bare);
        expect(redactMoraleSlot(foreign, 'battle', foreign)).toBe(foreign);
    });
});

describe('legacyCapShape', () => {
    const snapshot = { combatStats: { moraleCap: 1 } };

    it.each([
        ['no slot', undefined, true],
        ['a d20 slot without the cap', { key: 'd20', data: {} }, true],
        [
            'a d20 slot with the cap',
            { key: 'd20', data: { ext: { morale: { cap: 2 } } } },
            false,
        ],
        ['a foreign slot', { key: 'wfrp', data: {} }, false],
    ])('%s', (_name, slot, present) => {
        expect(legacyCapShape.present({ snapshot, slot })).toBe(present);
    });
});

import { describe, expect, it } from 'vitest';

import {
    FLAT_FIELDS,
    type FlatField,
    LEGACY_PARTICIPANTS,
    MAGIC_FIELDS,
    PSYCHOLOGY_FIELDS,
    slotData,
} from './legacy-fixtures';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { joinParticipant } from '@/lib/utils/battle/store/split-participant';
import { redactWfrpSlot } from '@/systems/wfrp/rules/redact';
import { SCENE_SLOT } from '@/systems/wfrp/rules/slots';
import {
    wfrpSceneSlot,
    wfrpState,
    withWfrpState,
} from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

const FOREIGN = {
    zzz: { rolls: [3, 7], by: 'unit-brute' },
    ext: { wfrpmagic: { channelledSl: 4 }, retaliation: { used: 1 } },
};

const withData = (data: Record<string, unknown>): BattleParticipant => {
    const p = makeParticipant({ id: 'p' });

    return {
        ...p,
        battleData: { ...p.battleData, system: { key: 'wfrp', data } },
    };
};

const MODULE_FIELDS: readonly string[] = [
    ...PSYCHOLOGY_FIELDS,
    ...MAGIC_FIELDS,
];

const BASE_FIELDS = FLAT_FIELDS.filter((f) => !MODULE_FIELDS.includes(f));

const dataOf = (p: BattleParticipant) => p.battleData.system?.data;

const holderOf = (field: FlatField) => {
    const row = LEGACY_PARTICIPANTS.find((r) => field in slotData(r));

    if (!row) throw new Error(`no fixture row holds ${field}`);

    return row;
};

describe('a write of the participant state', () => {
    it('keeps the keys the base does not know', () => {
        const next = withWfrpState(withData({ ...FOREIGN, sin: 2 }), {
            fortune: 1,
        });

        expect(dataOf(next)).toEqual({ ...FOREIGN, sin: 2, fortune: 1 });
        expect(wfrpState(next)).toEqual({ sin: 2, fortune: 1 });
    });

    it('keeps them when every own field is gone', () => {
        const next = withWfrpState(withData({ ...FOREIGN, sin: 2 }), {
            sin: undefined,
        });

        expect(dataOf(next)).toEqual(FOREIGN);
    });

    it('drops a broken value of an own field instead of taking it for a foreign one', () => {
        const next = withWfrpState(
            withData({ zzz: 1, fortune: 'many', momentum: 'yes' }),
            { sin: 1 }
        );

        expect(dataOf(next)).toEqual({ zzz: 1, sin: 1 });
    });

    it('takes nothing from the slot of another system', () => {
        const p = withData({});

        const next = withWfrpState(
            {
                ...p,
                battleData: {
                    ...p.battleData,
                    system: { key: 'd20', data: { zzz: 1 } },
                },
            },
            { sin: 1 }
        );

        expect(next.battleData.system).toEqual({
            key: 'wfrp',
            data: { sin: 1 },
        });
    });

    it.each(LEGACY_PARTICIPANTS.map((row) => [row.columns.id, row] as const))(
        'carries the whole saved state of %s through an unrelated write',
        (_id, row) => {
            const saved = joinParticipant(row, 'b1');

            const p = withWfrpState(
                withData({ ...slotData(row), ...FOREIGN }),
                { actLastRound: 9 }
            );

            expect(dataOf(p)).toEqual({
                ...slotData(row),
                ...FOREIGN,
                actLastRound: 9,
            });
            expect(dataOf(withWfrpState(saved, {}))).toEqual(slotData(row));
        }
    );

    it.each(BASE_FIELDS)('clears %s for good', (field) => {
        const { [field]: gone, ...rest } = slotData(holderOf(field));

        expect(gone).toBeDefined();

        const p = withWfrpState(withData({ [field]: gone, ...rest, zzz: 1 }), {
            [field]: undefined,
        });

        expect(dataOf(p)).toEqual({ ...rest, zzz: 1 });
        expect(dataOf(withWfrpState(p, {}))).toEqual({ ...rest, zzz: 1 });
    });
});

describe('a write of the scene state', () => {
    const prev = {
        key: 'wfrp',
        data: { [ParticipantSide.ALLY]: true, storm: { rounds: 3 } },
    };

    it('replaces the momentum and keeps the keys the base does not know', () => {
        expect(wfrpSceneSlot({ [ParticipantSide.ENEMY]: true }, prev)).toEqual({
            key: 'wfrp',
            data: { [ParticipantSide.ENEMY]: true, storm: { rounds: 3 } },
        });
        expect(wfrpSceneSlot({}, prev).data).toEqual({ storm: { rounds: 3 } });
    });

    it('starts from nothing without a slot of its own', () => {
        const slot = wfrpSceneSlot({ [ParticipantSide.ALLY]: true }, null);

        expect(SCENE_SLOT.read(slot)).toEqual({ [ParticipantSide.ALLY]: true });
        expect(
            wfrpSceneSlot({}, { key: 'd20', data: { swap: 1 } }).data
        ).toEqual({});
    });
});

describe('an enemy viewer', () => {
    it('never sees a key the base does not know', () => {
        const slot = { key: 'wfrp', data: { ...FOREIGN, critWounds: 1 } };

        expect(redactWfrpSlot(slot, 'battle', slot)).toEqual({
            key: 'wfrp',
            data: { critWounds: 1 },
        });
    });
});

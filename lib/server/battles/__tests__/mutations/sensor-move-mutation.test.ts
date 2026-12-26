import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { sensorMoveMutation } from '@/lib/server/battles/mutations/sensor-move/sensor-move-mutation';
import { BattleAccessError } from '@/lib/utils/battle/store';
import type { BattleMapConfig } from '@/types/battle-grid';

const map: BattleMapConfig = {
    cols: 20,
    rows: 20,
    background: null,
    opacity: 0.3,
    sensors: {
        'c#sensor0': {
            casterId: 'hero',
            spellId: 'eye',
            spellName: 'Arcane Eye',
            kind: 'sight',
            anchor: { cell: { x: 4, y: 4 } },
            radius: 6,
            untilRound: 9,
            eye: true,
            move: { feet: 30, by: 'bonusAction' },
        },
        'c#sensor1': {
            casterId: 'hero',
            spellId: 'clair',
            spellName: 'Clairvoyance',
            kind: 'sight',
            anchor: { cell: { x: 4, y: 4 } },
            radius: 6,
            untilRound: 9,
            eye: true,
        },
    },
};

const ctx = (over: Parameters<typeof context>[0] = {}) => {
    const base = context(over);

    return { ...base, meta: { ...base.meta, map } };
};

const to = { x: 8, y: 4 };

describe('sensor-move mutation', () => {
    it('moves the eye for the caster, spends the bonus action, returns the map', () => {
        const out = sensorMoveMutation(ctx(), { sensorId: 'c#sensor0', to });

        expect(out.scene?.map?.sensors?.['c#sensor0'].anchor).toEqual({
            cell: to,
        });
        expect(out.participants[0].actionFlags.hasUsedBonusAction).toBe(true);
        expect(out.events).toHaveLength(1);
    });

    it('rejects another player and an off-turn caster with 403', () => {
        expect(() =>
            sensorMoveMutation(ctx({ userId: 'user-2' }), {
                sensorId: 'c#sensor0',
                to,
            })
        ).toThrow(BattleAccessError);
        expect(() =>
            sensorMoveMutation(
                ctx({ scene: { ...context().scene, turnIndex: 1 } }),
                { sensorId: 'c#sensor0', to }
            )
        ).toThrow(BattleAccessError);
    });

    it('rejects too far, a spent action and an immovable sensor with 422', () => {
        expect(() =>
            sensorMoveMutation(ctx(), {
                sensorId: 'c#sensor0',
                to: { x: 19, y: 4 },
            })
        ).toThrow(
            expect.objectContaining({
                code: 'action_rejected',
                message: API_ERRORS.ZONE_MOVE_TOO_FAR,
            })
        );

        const spent = {
            ...hero,
            actionFlags: { ...hero.actionFlags, hasUsedBonusAction: true },
        };

        expect(() =>
            sensorMoveMutation(ctx({ participants: [spent, goblin] }), {
                sensorId: 'c#sensor0',
                to,
            })
        ).toThrow(expect.objectContaining({ code: 'action_used' }));
        expect(() =>
            sensorMoveMutation(ctx(), { sensorId: 'c#sensor1', to })
        ).toThrow(
            expect.objectContaining({
                message: API_ERRORS.ZONE_MOVE_NOT_MOVABLE,
            })
        );
    });

    it('lets the DM move it off turn without spending an action', () => {
        const out = sensorMoveMutation(
            ctx({
                isDM: true,
                userId: 'dm',
                scene: { ...context().scene, turnIndex: 1 },
            }),
            { sensorId: 'c#sensor0', to }
        );

        expect(out.scene?.map?.sensors?.['c#sensor0'].anchor).toEqual({
            cell: to,
        });
        expect(out.participants[0].actionFlags.hasUsedBonusAction).toBe(false);
    });

    it('charges the DM on the own turn of the caster, unless a free move is asked for', () => {
        const dm = { isDM: true, userId: 'dm' };

        const spent = sensorMoveMutation(ctx(dm), {
            sensorId: 'c#sensor0',
            to,
        }).participants;

        expect(spent[0].actionFlags.hasUsedBonusAction).toBe(true);

        const again = ctx({ ...dm, participants: spent });

        expect(() =>
            sensorMoveMutation(again, { sensorId: 'c#sensor0', to })
        ).toThrow(expect.objectContaining({ code: 'action_used' }));
        expect(
            sensorMoveMutation(again, {
                sensorId: 'c#sensor0',
                to,
                free: true,
            }).participants
        ).toEqual(spent);
    });
});

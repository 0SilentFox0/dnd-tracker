import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { zoneMoveMutation } from '@/lib/server/battles/mutations/zone-move/zone-move-mutation';
import { spellZoneHazard } from '@/lib/utils/battle/spell/zones/hazard';
import { BattleAccessError } from '@/lib/utils/battle/store';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const spell: CastableSpell = {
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
            zone: { rounds: 5, move: { feet: 30, by: 'bonusAction' } },
        },
        resolution: { kind: 'auto' },
        effects: [],
        raceModifiers: [],
    },
};

const map = spellZoneHazard({
    map: { cols: 20, rows: 20, background: null, opacity: 0.3 },
    spell,
    cells: ['3:3', '4:3', '3:4', '4:4'],
    round: 1,
    casterId: 'hero',
    caster: hero,
    dc: 12,
    centre: { x: 4, y: 4 },
}) as BattleMapConfig;

const zoneId = Object.keys(map.spellZones ?? {})[0];

const ctx = (over: Parameters<typeof context>[0] = {}) => {
    const base = context(over);

    return { ...base, meta: { ...base.meta, map } };
};

describe('zone-move mutation', () => {
    it('moves the zone for the caster and spends the bonus action', () => {
        const out = zoneMoveMutation(ctx(), { zoneId, to: { x: 8, y: 4 } });

        expect(out.scene?.map?.spellZones?.[zoneId].centre).toEqual({
            x: 8,
            y: 4,
        });
        expect(
            (out.participants[0] as BattleParticipant).actionFlags
                .hasUsedBonusAction
        ).toBe(true);
        expect(out.events).toHaveLength(1);
    });

    it('rejects a player off turn with 403', () => {
        expect(() =>
            zoneMoveMutation(
                ctx({ scene: { ...context().scene, turnIndex: 1 } }),
                { zoneId, to: { x: 8, y: 4 } }
            )
        ).toThrow(BattleAccessError);
    });

    it('rejects too far and a spent action with a rule error', () => {
        expect(() =>
            zoneMoveMutation(ctx(), { zoneId, to: { x: 19, y: 4 } })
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
            zoneMoveMutation(ctx({ participants: [spent, goblin] }), {
                zoneId,
                to: { x: 8, y: 4 },
            })
        ).toThrow(expect.objectContaining({ code: 'action_used' }));
    });

    it('lets the DM move a zone off turn', () => {
        const out = zoneMoveMutation(
            ctx({
                isDM: true,
                userId: 'dm',
                scene: { ...context().scene, turnIndex: 1 },
            }),
            { zoneId, to: { x: 8, y: 4 } }
        );

        expect(out.scene?.map?.spellZones?.[zoneId].centre).toEqual({
            x: 8,
            y: 4,
        });
    });

    const dm = { isDM: true, userId: 'dm' };

    const spent = {
        ...hero,
        actionFlags: { ...hero.actionFlags, hasUsedBonusAction: true },
    };

    it('charges the DM on the own turn of the caster what it charges a player', () => {
        const out = zoneMoveMutation(ctx(dm), { zoneId, to: { x: 8, y: 4 } });

        const caster = out.participants[0] as BattleParticipant;

        expect(caster.actionFlags.hasUsedBonusAction).toBe(true);
        expect(() =>
            zoneMoveMutation(ctx({ ...dm, participants: [caster, goblin] }), {
                zoneId,
                to: { x: 9, y: 4 },
            })
        ).toThrow(expect.objectContaining({ code: 'action_used' }));
    });

    it.each([
        ['asks for a free move', {}, true],
        ['moves it off turn', { scene: { ...context().scene, turnIndex: 1 } }, false],
    ])(
        'corrects for nothing when the DM %s, even after the action',
        (_name, over, free) => {
            const out = zoneMoveMutation(
                ctx({ ...dm, ...over, participants: [spent, goblin] }),
                { zoneId, to: { x: 8, y: 4 }, ...(free && { free }) }
            );

            expect(out.scene?.map?.spellZones?.[zoneId].centre).toEqual({
                x: 8,
                y: 4,
            });
            expect(out.participants[0]).toEqual(spent);
        }
    );

    it('does not let a player call a move free', () => {
        expect(() =>
            zoneMoveMutation(ctx({ participants: [spent, goblin] }), {
                zoneId,
                to: { x: 8, y: 4 },
                free: true,
            })
        ).toThrow(expect.objectContaining({ code: 'action_used' }));
    });
});

import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { zoneMoveMutation } from '@/lib/server/battles/mutations/zone-move/zone-move-mutation';
import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { spellZoneHazard } from '@/lib/utils/battle/spell/zones/hazard';
import { BattleAccessError } from '@/lib/utils/battle/store';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ACTION_BUDGETS_DEFAULTS } from '@/lib/utils/rules/action-budgets/defaults';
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
    zoneKey: opaqueZoneKey,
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
        [
            'moves it off turn',
            { scene: { ...context().scene, turnIndex: 1 } },
            false,
        ],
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

describe('zone-move against an extra action for attacks only', () => {
    const [main, minor] = ACTION_BUDGETS_DEFAULTS.budgets;

    const rules = {
        ...DEFAULT_RULES,
        actionBudgets: {
            ...ACTION_BUDGETS_DEFAULTS,
            mode: 'own' as const,
            budgets: [{ ...main, perTurn: 3 }, minor],
            costs: { spell: { budget: 'minor', amount: 1 } },
        },
    };

    const byAction = spellZoneHazard({
        zoneKey: opaqueZoneKey,
        map: { cols: 20, rows: 20, background: null, opacity: 0.3 },
        spell: {
            ...spell,
            definition: {
                ...spell.definition,
                targeting: {
                    ...spell.definition.targeting,
                    zone: { rounds: 5, move: { feet: 30, by: 'action' } },
                } as CastableSpell['definition']['targeting'],
            },
        },
        cells: ['3:3', '4:3'],
        round: 1,
        casterId: 'hero',
        caster: hero,
        dc: 12,
        centre: { x: 4, y: 4 },
    }) as BattleMapConfig;

    it('refuses to move the zone with it', () => {
        const restricted = {
            ...hero,
            battleData: {
                ...hero.battleData,
                actionBudget: { spent: { main: 2 } },
                restrictedActions: { only: ['attack1' as const], left: 1 },
            },
        };

        const base = context({ participants: [restricted, goblin] });

        expect(() =>
            zoneMoveMutation(
                { ...base, meta: { ...base.meta, map: byAction, rules } },
                {
                    zoneId: Object.keys(byAction.spellZones ?? {})[0],
                    to: { x: 8, y: 4 },
                }
            )
        ).toThrow(expect.objectContaining({ code: 'action_rejected' }));
    });
});

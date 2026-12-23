import { describe, expect, it } from 'vitest';

import { context, participant } from './fixtures';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide } from '@/lib/constants/battle';
import { abilityActionMutation } from '@/lib/server/battles/mutations/ability-action/ability-action-mutation';
import { bonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const curse = (event: 'action' | 'bonusAction') =>
    resolved({
        id: event,
        name: 'Curse',
        trigger: { event },
        targetSide: 'enemy',
        limits: { perBattle: 1 },
        effects: [
            {
                kind: 'dealDamage',
                amount: 3,
                damageType: 'necrotic',
                target: 'eventTarget',
            },
        ],
    });

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 2 } },
});

const base = participant('hero', { controlledBy: 'user-1' });

const abilities = { action: curse('action'), bonusAction: curse('bonusAction') };

const hero = at(
    {
        ...base,
        battleData: {
            ...base.battleData,
            resolvedAbilities: Object.values(abilities),
        },
    },
    1
);

const foe = (id: string, x: number) =>
    at(participant(id, { side: ParticipantSide.ENEMY, controlledBy: 'dm' }), x);

const run = {
    action: (id: string, isDM = false) =>
        abilityActionMutation(ctx(isDM), {
            participantId: 'hero',
            abilityKey: abilities.action.key,
            targetParticipantIds: [id],
        }),
    bonusAction: (id: string, isDM = false) =>
        bonusActionMutation(ctx(isDM), {
            participantId: 'hero',
            abilityKey: abilities.bonusAction.key,
            targetParticipantId: id,
        }),
};

function ctx(isDM: boolean) {
    const c = context({
        participants: [hero, foe('near', 3), foe('far', 20)],
        isDM,
    });

    return {
        ...c,
        meta: {
            ...c.meta,
            map: { cols: 30, rows: 5, background: null, opacity: 1 },
            mapState: {
                removedEdges: [],
                doors: {},
                fog: { mode: 'vision' as const, revealed: [], visionRadius: 3 },
            },
        },
    };
}

describe.each(['action', 'bonusAction'] as const)(
    'an ability used as %s in a battle with fog',
    (slot) => {
        it.each([
            ['an id that is not in the battle', 'ghost'],
            ['an enemy in the fog', 'far'],
        ])('%s is refused', async (_name, id) => {
            await expect(run[slot](id)).rejects.toMatchObject({
                code: 'invalid_target',
                message: API_ERRORS.NOT_FOUND,
                params: undefined,
            });
        });

        it.each([
            ['an enemy in sight', 'near', false],
            ['the DM picks an enemy in the fog', 'far', true],
        ])('%s: accepted', async (_name, id, isDM) => {
            const out = await run[slot](id, isDM);

            expect(
                out.participants.find((p) => p.basicInfo.id === id)?.combatStats
                    .currentHp
            ).toBe(17);
        });
    }
);

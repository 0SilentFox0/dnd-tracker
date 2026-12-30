import { describe, expect, it } from 'vitest';

import { context, participant } from './fixtures';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide } from '@/lib/constants/battle';
import { abilityActionMutation } from '@/lib/server/battles/mutations/ability-action/ability-action-default';
import { bonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-default';
import {
    VEIL,
    withEffect,
} from '@/lib/server/battles/mutations/spell/__tests__/fog-fixtures';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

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

const abilities = {
    action: curse('action'),
    bonusAction: curse('bonusAction'),
};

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

type Hiding = 'fog' | 'dark' | 'maze' | 'invisible';

const run = {
    action: (id: string, isDM = false, by: Hiding = 'fog', veil = false) =>
        abilityActionMutation(ctx(isDM, by, veil), {
            participantId: 'hero',
            abilityKey: abilities.action.key,
            targetParticipantIds: [id],
        }),
    bonusAction: (id: string, isDM = false, by: Hiding = 'fog', veil = false) =>
        bonusActionMutation(ctx(isDM, by, veil), {
            participantId: 'hero',
            abilityKey: abilities.bonusAction.key,
            targetParticipantId: id,
        }),
};

const MAP = { cols: 30, rows: 5, background: null, opacity: 1 };

const MAPS: Record<Hiding, BattleMapConfig> = {
    fog: MAP,
    dark: { ...MAP, ambientLight: 'darkness' },
    maze: mazeMap({}, MAP.cols, MAP.rows),
    invisible: MAP,
};

function ctx(isDM: boolean, by: Hiding, veil: boolean) {
    const far = foe('far', 20);

    const c = context({
        participants: [
            hero,
            foe('near', 3),
            veil || by === 'invisible' ? withEffect(far, VEIL) : far,
        ],
        isDM,
    });

    return {
        ...c,
        meta: {
            ...c.meta,
            map: MAPS[by],
            mapState: {
                removedEdges: [],
                doors: {},
                fog: {
                    mode: by === 'fog' ? ('vision' as const) : ('off' as const),
                    revealed: [],
                    visionRadius: 3,
                },
            },
        },
    };
}

describe.each(['action', 'bonusAction'] as const)(
    'an ability used as %s in a battle with fog',
    (slot) => {
        it.each<[string, string, Hiding]>([
            ['an id that is not in the battle', 'ghost', 'fog'],
            ['an enemy in the fog', 'far', 'fog'],
            ['an enemy in the dark', 'far', 'dark'],
            ['an enemy behind the bend of a maze', 'far', 'maze'],
        ])('%s is refused', async (_name, id, by) => {
            await expect(run[slot](id, false, by)).rejects.toMatchObject({
                code: 'invalid_target',
                message: API_ERRORS.NOT_FOUND,
                params: undefined,
            });
        });

        it.each<Hiding>(['fog', 'dark', 'maze'])(
            'an invisible enemy hidden by %s as well is a target like in the open',
            async (by) => {
                const out = await run[slot]('far', false, by, true);

                expect(
                    out.participants.find((p) => p.basicInfo.id === 'far')
                        ?.combatStats.currentHp
                ).toBe(17);
            }
        );

        it.each<[string, string, boolean, Hiding]>([
            ['an enemy in sight', 'near', false, 'fog'],
            ['the DM picks an enemy in the fog', 'far', true, 'fog'],
            ['an invisible enemy', 'far', false, 'invisible'],
        ])('%s: accepted', async (_name, id, isDM, by) => {
            const out = await run[slot](id, isDM, by);

            expect(
                out.participants.find((p) => p.basicInfo.id === id)?.combatStats
                    .currentHp
            ).toBe(17);
        });
    }
);

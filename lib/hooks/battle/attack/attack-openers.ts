import type { AttackActionsContext } from '@/lib/hooks/battle/attack/attack-actions-types';
import { rollD20s, rollDamage } from '@/lib/hooks/battle/attack/attack-rolls';
import type { AttackScope } from '@/lib/hooks/battle/attack/attack-scope';
import {
    forcedFor,
    quickAttackAllowed,
    rollOutcomeOf,
} from '@/lib/utils/battle/flows';
import type { BattleAttack } from '@/types/battle';

/** `attackId` of the pool, else its first weapon */
const weaponOf = (pool: BattleAttack[], attackId?: string) =>
    (attackId && pool.find((a) => (a.id ?? a.name) === attackId)) || pool[0];

const wizardOpener =
    (
        { attacker, pools, flow: { dispatch }, attackCtx }: AttackActionsContext,
        { byId, describe, preselectAll }: AttackScope
    ) =>
    (
        targetId?: string,
        attackId?: string,
        opts: { offHand?: boolean } = {}
    ) => {
        const offHand = !!opts.offHand;

        const pool = offHand ? pools.off : pools.main;

        const first = pool[0];

        if (!first) return;

        const target = targetId ? byId(targetId) : undefined;

        if (!target) {
            dispatch({
                type: 'OPEN',
                weaponCount: pool.length,
                ...describe(first),
                ...(offHand && { offHand }),
            });
            preselectAll(first);

            return;
        }

        const chosen = weaponOf(pool, attackId);

        const picked = pool.length === 1 || !!attackId;

        dispatch({
            type: 'OPEN',
            weaponCount: pool.length,
            ...describe(chosen),
            targetIds: [target.basicInfo.id],
            picked,
            ...(offHand && { offHand }),
        });

        if (picked) {
            if (pool.length > 1)
                dispatch({ type: 'SELECT_WEAPON', ...describe(chosen) });

            const forced = attacker
                ? forcedFor(attacker, target, chosen, attackCtx)
                : undefined;

            dispatch({
                type: 'CONFIRM_TARGETS',
                forced: { [target.basicInfo.id]: forced },
            });
        }
    };

/** Two ways into the attack flow: the wizard and the one-click card */
export function attackOpeners(
    context: AttackActionsContext,
    scope: AttackScope
) {
    const {
        attacker,
        pools,
        flow: { dispatch },
        attackCtx,
        serverJudged,
        systemInput,
        dice,
    } = context;

    const { byId, hitsAll, describe } = scope;

    const open = wizardOpener(context, scope);

    const quickAllowed = (a: BattleAttack) =>
        quickAttackAllowed({
            maxTargets: describe(a).maxTargets,
            hitsAllEnemies: hitsAll,
            systemInput,
        });

    const quick = (targetId: string, attackId?: string) => {
        const pool = pools.main;

        const target = byId(targetId);

        const chosen = weaponOf(pool, attackId);

        if (!attacker || !target || !chosen) return;

        if (!quickAllowed(chosen)) return open(targetId, attackId);

        const info = describe(chosen);

        const forced = forcedFor(attacker, target, chosen, attackCtx);

        const rollMode = forced?.mode ?? 'normal';

        dispatch({
            type: 'OPEN',
            weaponCount: pool.length,
            ...info,
            targetIds: [targetId],
            picked: true,
        });
        dispatch({ type: 'CONFIRM_TARGETS', forced: { [targetId]: forced } });

        const damage = rollDamage(info.diceSlots);

        if (serverJudged)
            return dispatch({
                type: 'QUICK_ROLL',
                outcome: 'hit',
                judge: 'server',
                damage,
            });

        const { d20, second } = rollD20s(dice, rollMode);

        dispatch({
            type: 'QUICK_ROLL',
            d20,
            second,
            outcome: rollOutcomeOf(attacker, target, chosen, attackCtx, {
                d20,
                second,
                mode: rollMode,
            }),
            damage,
        });
    };

    return { open, quick, quickAllowed };
}

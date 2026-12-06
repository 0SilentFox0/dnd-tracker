import { removeEffects, textRef } from '@/lib/utils/battle/kit';
import type {
    TargetableCtx,
    TargetableResult,
} from '@/lib/utils/rules/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { WfrpAttackGateSchema } from '@/systems/wfrp/rules/ability-effects';
import { wfrpResistTest } from '@/systems/wfrp/rules/magic/resist-test';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

const grantedEffects = (p: BattleParticipant, kind: string) =>
    p.battleData.activeEffects.flatMap((e) =>
        (e.granted?.abilities ?? []).flatMap((a) =>
            a.effects.filter((x) => x.kind === kind)
        )
    );

export const isInvisible = (p: BattleParticipant): boolean =>
    grantedEffects(p, 'wfrpInvisible').length > 0;

/** Invisibility ends when the bearer attacks or casts */
export const withoutInvisibility = (p: BattleParticipant): BattleParticipant =>
    !isInvisible(p)
        ? p
        : removeEffects(p, (e) =>
              !!e.granted?.abilities.some((a) =>
                  a.effects.some((x) => (x.kind as string) === 'wfrpInvisible')
              )
          ).participant;

/** Invisible bearers cannot be picked by enemies; an attack gate (Blessing of Protection, p221) costs the enemy a test, and a failure spends nothing */
export function wfrpTargetable(ctx: TargetableCtx): TargetableResult {
    const { attacker, target } = ctx;

    if (isInvisible(target))
        return { ok: false, refuse: WFRP_ERRORS.TARGET_INVISIBLE };

    const gates = grantedEffects(target, 'wfrpAttackGate');

    if (
        gates.length > 0 &&
        wfrpState(attacker).gateFailed?.includes(target.basicInfo.id)
    )
        return { ok: false, refuse: WFRP_ERRORS.GATE_FAILED };

    for (const raw of gates) {
        const gate = WfrpAttackGateSchema.safeParse(raw);

        if (!gate.success) continue;

        const res = wfrpResistTest({
            target: attacker,
            caster: target,
            participants: ctx.participants,
            test: gate.data.test,
            difficulty: gate.data.difficulty,
            castSl: 0,
            rules: ctx.rules,
            map: ctx.map,
            rng: ctx.rng,
        });

        if (!res.passed)
            return {
                ok: false,
                attacker: withWfrpState(attacker, {
                    gateFailed: [
                        ...(wfrpState(attacker).gateFailed ?? []),
                        target.basicInfo.id,
                    ],
                }),
                blocked: [
                    textRef('battleWfrp.log.attackGateFailed', {
                        name: attacker.basicInfo.name,
                        bearer: target.basicInfo.name,
                    }),
                    ...res.lines,
                ],
            };
    }

    return { ok: true };
}

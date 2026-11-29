import { textRef } from '@/lib/i18n/text-ref';
import { replaceParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { dropBreakOnDamage } from '@/lib/utils/abilities/engine/effects/hp';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { fumbleOutcome } from '@/systems/wfrp/rules/combat/fumble';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { ACTION_SLOT, ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleParticipant } from '@/types/battle';

function woundAttacker(
    ctx: ResolveAttackCtx,
    before: BattleParticipant,
    wounds: number
) {
    const after = dropBreakOnDamage(
        {
            ...before,
            combatStats: {
                ...before.combatStats,
                currentHp: Math.max(0, before.combatStats.currentHp - wounds),
            },
        },
        wounds
    );

    return applyDamageConsequences({
        before,
        after,
        amount: wounds,
        rules: ctx.rules,
        rng: ctx.rng,
        participants: replaceParticipant(ctx.participants, after),
    });
}

export function withFumble(
    ctx: ResolveAttackCtx,
    r: ResolvedAttack
): ResolvedAttack {
    const details = ACTION_SLOT.read(r.attackRoll.system)?.attack;

    const slot = ATTACK_SLOT.read(ctx.attack.system);

    const edition = editionOf(ctx.rules);

    const fumble =
        details &&
        fumbleOutcome({
            details,
            attacker: ctx.attacker,
            group: slot?.group,
            edition,
            ...(edition.gearModel === 'canon' && {
                blast: {
                    weapon: ctx.attack.damageBonus ?? 0,
                    noSb: slot?.noSb,
                },
            }),
            rules: ctx.rules,
            rng: ctx.rng,
            scene: {
                attack: ctx.attack,
                participants: ctx.participants,
                map: ctx.map,
            },
        });

    if (!fumble) return r;

    const applied = (p: BattleParticipant) =>
        fumble.update(r.attackerUpdate?.(p) ?? p);

    const draws: number[] = [];

    const recording = () => {
        const v = ctx.rng();

        draws.push(v);

        return v;
    };

    const woundLines =
        fumble.wounds > 0
            ? [
                  textRef('battleWfrp.log.fumbleWounds', {
                      name: ctx.attacker.basicInfo.name,
                      wounds: fumble.wounds,
                  }),
                  ...woundAttacker(
                      { ...ctx, rng: recording },
                      applied(ctx.attacker),
                      fumble.wounds
                  ).messages,
              ]
            : [];

    return {
        ...r,
        lines: [...r.lines, ...fumble.lines, ...woundLines],
        attackerUpdate: (p) => {
            if (fumble.wounds <= 0) return applied(p);

            let i = 0;

            // Replays the dry run's draws so the log and the applied state agree
            const replay = () => draws[i++] ?? ctx.rng();

            return woundAttacker(
                { ...ctx, rng: replay },
                applied(p),
                fumble.wounds
            ).participant;
        },
    };
}

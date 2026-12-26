import { textRef } from '@/lib/utils/battle/kit';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { fumbleOutcome } from '@/systems/wfrp/rules/combat/crit/fumble';
import { loseWounds } from '@/systems/wfrp/rules/combat/damage/direct-damage';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { ACTION_SLOT, ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleParticipant } from '@/types/battle';

function woundAttacker(
    ctx: ResolveAttackCtx,
    before: BattleParticipant,
    wounds: number
) {
    return loseWounds(ctx.participants, before, wounds, {
        rules: ctx.rules,
        rng: ctx.rng,
        round: ctx.round ?? 0,
        map: ctx.map,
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
                round: ctx.round,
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

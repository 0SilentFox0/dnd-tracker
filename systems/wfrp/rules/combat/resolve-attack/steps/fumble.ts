import { splitGuardedDamage, textRef } from '@/lib/utils/battle/kit';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { loseWounds } from '@/systems/wfrp/rules/combat/direct-damage';
import { fumbleOutcome } from '@/systems/wfrp/rules/combat/fumble';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { ACTION_SLOT, ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

function woundOf(
    ctx: ResolveAttackCtx,
    before: BattleParticipant,
    wounds: number
) {
    return loseWounds(ctx.participants, before, wounds, {
        rules: ctx.rules,
        rng: ctx.rng,
        round: ctx.round ?? 0,
        map: ctx.map,
        guardSettled: true,
    });
}

type Change = (p: BattleParticipant) => BattleParticipant;

/** Changes and then wounds one creature; the dry run's log lines and the applied state agree */
function woundsAfter(
    ctx: ResolveAttackCtx,
    who: BattleParticipant,
    change: Change,
    wounds: number
): { lines: LogLine[]; apply: Change } {
    if (wounds <= 0) return { lines: [], apply: change };

    const draws: number[] = [];

    const recording = () => {
        const v = ctx.rng();

        draws.push(v);

        return v;
    };

    const { messages } = woundOf(
        { ...ctx, rng: recording },
        change(who),
        wounds
    );

    return {
        lines: messages,
        apply: (p) => {
            let i = 0;

            const replay = () => draws[i++] ?? ctx.rng();

            return woundOf({ ...ctx, rng: replay }, change(p), wounds)
                .participant;
        },
    };
}

/** The attacker's guardian takes its share as an update of its own; one update cannot wound two creatures */
function guardShare(
    ctx: ResolveAttackCtx,
    r: ResolvedAttack,
    wounds: number
) {
    const split = splitGuardedDamage(
        ctx.participants,
        ctx.attacker.basicInfo.id,
        wounds
    );

    const id = split.guardianId;

    const guardian = ctx.participants.find((p) => p.basicInfo.id === id);

    if (!guardian || (r.guardianUpdate && r.guardianUpdate.id !== id))
        return { own: wounds, lines: [], update: r.guardianUpdate };

    const shared = woundsAfter(
        ctx,
        guardian,
        r.guardianUpdate?.apply ?? ((p) => p),
        split.guardianDamage
    );

    return {
        own: split.targetDamage,
        lines: [
            textRef('battleLog.attack.guard', {
                guardian: guardian.basicInfo.name,
                damage: split.guardianDamage,
                target: ctx.attacker.basicInfo.name,
            }),
            ...shared.lines,
        ],
        update: { id: guardian.basicInfo.id, apply: shared.apply },
    };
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

    const share = guardShare(ctx, r, fumble.wounds);

    const own = woundsAfter(
        ctx,
        ctx.attacker,
        (p) => fumble.update(r.attackerUpdate?.(p) ?? p),
        share.own
    );

    const woundLines =
        fumble.wounds > 0
            ? [
                  textRef('battleWfrp.log.fumbleWounds', {
                      name: ctx.attacker.basicInfo.name,
                      wounds: fumble.wounds,
                  }),
                  ...own.lines,
                  ...share.lines,
              ]
            : [];

    return {
        ...r,
        lines: [...r.lines, ...fumble.lines, ...woundLines],
        attackerUpdate: own.apply,
        ...(share.update && { guardianUpdate: share.update }),
    };
}

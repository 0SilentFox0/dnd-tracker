import {
    collectModifiers,
    dynamicTextRef,
    type Ruleset,
    textRef,
} from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import { WfrpOnCritTakenSchema } from '@/systems/wfrp/rules/ability-effects';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { isWfrpConditionKey } from '@/systems/wfrp/rules/conditions/catalog';
import type { EditionProfile } from '@/systems/wfrp/rules/edition';
import { wfrpResistTest } from '@/systems/wfrp/rules/percentile/resist-test';
import type { BattleParticipant } from '@/types/battle';
import type { TextRef } from '@/types/text';

/** A bearer of `wfrpOnCritTaken` rolls its test after a Critical Wound; each failure applies its conditions */
export function critTakenReaction(
    p: BattleParticipant,
    ctx: {
        rng: Rng;
        rules: Ruleset;
        round: number;
        edition?: Pick<EditionProfile, 'conditionModel'>;
    }
): { participant: BattleParticipant; note: TextRef } | undefined {
    const { entries } = collectModifiers([p], p.basicInfo.id, {
        systemKind: 'wfrpOnCritTaken',
    });

    let participant = p;

    let failed = false;

    for (const entry of entries) {
        const parsed = WfrpOnCritTakenSchema.safeParse(entry.effect);

        if (!parsed.success) continue;

        const { test, difficulty, onFail } = parsed.data;

        const r = wfrpResistTest({
            target: participant,
            caster: participant,
            participants: [participant],
            test,
            difficulty,
            castSl: 0,
            rules: ctx.rules,
            rng: ctx.rng,
        });

        if (r.passed) continue;

        failed = true;

        for (const { condition, levels } of onFail)
            if (isWfrpConditionKey(condition))
                participant = applyWfrpConditionTo(participant, {
                    rng: ctx.rng,
                    key: condition,
                    levels,
                    round: ctx.round,
                    sourceName: dynamicTextRef(`battleWfrp.conditions.${condition}.label`),
                    edition: ctx.edition,
                }).participant;
    }

    return failed
        ? {
              participant,
              note: textRef('battleWfrp.log.critReaction', { name: p.basicInfo.name }),
          }
        : undefined;
}

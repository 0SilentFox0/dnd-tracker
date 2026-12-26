import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { upsertTimedEffect } from '@/lib/utils/abilities/engine/effects/timed-effects';
import { immunityKey } from '@/lib/utils/battle/cast-tags';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { suppressConditionsEffect } from '@/lib/utils/battle/spell/suppress';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

export const isSuppressConditions = (
    e: SpellEffect
): e is Extract<SpellEffect, { kind: 'suppressConditions' }> =>
    e.kind === 'suppressConditions';

export function applySuppressConditions(input: {
    flow: ActionFlow;
    effects: SpellEffect[];
    targetIds: string[];
    round: number;
    spellId: string;
}): void {
    const { flow, effects, targetIds, round, spellId } = input;

    for (const effect of effects.filter(isSuppressConditions))
        for (const id of targetIds) {
            const target = findParticipant(flow.ps, id);

            if (!target) continue;

            const suppressed = suppressConditionsEffect(target, effect, round);

            const next = effect.immune
                ? upsertTimedEffect(
                      suppressed,
                      {
                          timedKey: immunityKey(`spell:${spellId}`),
                          name: spellId,
                          type: 'buff',
                          rounds: effect.rounds,
                          stackable: false,
                          abilityEffects: [
                              {
                                  kind: 'flag',
                                  flag: 'conditionImmunity',
                                  conditions: [...effect.conditions],
                              },
                          ],
                      },
                      round
                  )
                : suppressed;

            if (next === target) continue;

            flow.ps = replaceParticipant(flow.ps, next);
            flow.messages.push(
                textRef('battleLog.spellFx.conditionsSuppressed', {
                    target: target.basicInfo.name,
                    rounds: effect.rounds,
                })
            );
        }
}

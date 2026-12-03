import { textRef } from '@/lib/i18n/text-ref';
import { durationRounds } from '@/lib/utils/abilities/engine/core/duration';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { Ability, StaticEffect } from '@/lib/utils/abilities/schema';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import {
    grantAbilitiesOf,
    type Outcome,
} from '@/lib/utils/battle/spell/cast/state';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';

interface GrantAbilityInput {
    flow: ActionFlow;
    effects: SpellEffect[];
    casterId: string;
    targetIds: string[];
    outcomes?: ReadonlyMap<string, Outcome>;
    ability: ResolvedAbility;
    saveDc: number | undefined;
    round: number;
    optionIndex?: number;
}

export const withCasterDc = (a: Ability, dc: number | undefined): Ability =>
    dc !== undefined && a.save ? { ...a, save: { ...a.save, dc } } : a;

export function applyGrantAbilities({
    flow,
    effects,
    casterId,
    targetIds,
    outcomes,
    ability,
    saveDc,
    round,
    optionIndex,
}: GrantAbilityInput): void {
    for (const { effect, slot } of grantAbilitiesOf(effects, optionIndex)) {
        const holders =
            effect.target === 'self'
                ? [casterId]
                : targetIds.filter((id) => {
                      const o = outcomes?.get(id);

                      return !o || (!o.skip && !o.negateEffects);
                  });

        const timedKey = `${ability.key}#${slot}@${casterId}`;

        const rounds = durationRounds(
            effect.duration,
            findParticipant(flow.ps, casterId),
            flow.ctx.rng
        );

        const granted: ResolvedAbility = {
            ...withCasterDc(
                effect.ability,
                effect.useCasterDc ? saveDc : undefined
            ),
            key: `grant:${ability.key}#${slot}:${effect.ability.id}`,
            source: {
                type: 'effect',
                id: timedKey,
                name: ability.name,
                icon: ability.source.icon ?? null,
            },
        };

        for (const id of holders) {
            const holder = findParticipant(flow.ps, id);

            if (!holder) continue;

            const hostile =
                id !== casterId &&
                isHostile(
                    flow.ctx.map,
                    findParticipant(flow.ps, casterId) ?? holder,
                    holder
                );

            const next = upsertTimedEffect(
                holder,
                {
                    timedKey,
                    name: ability.name,
                    type:
                        effect.saveEnds || effect.markers || hostile
                            ? 'debuff'
                            : 'buff',
                    rounds,
                    stackable: false,
                    ...(effect.saveEnds &&
                        saveDc !== undefined && {
                            saveEnds: {
                                ability: effect.saveEnds.ability,
                                dc: saveDc,
                            },
                        }),
                    ...(effect.modifiers && {
                        abilityEffects: effect.modifiers.map(
                            ({ duration: _d, target: _t, ...rest }) => rest
                        ) as StaticEffect[],
                    }),
                    ...(effect.markers && {
                        effects: effect.markers.map((type) => ({
                            type,
                            value: 100,
                        })),
                    }),
                    source: effectSource(
                        findParticipant(flow.ps, casterId),
                        ability
                    ),
                    granted: {
                        abilities: [granted],
                        casterId,
                        ...(effect.consumeOnUse && { consumeOnUse: true }),
                    },
                },
                round
            );

            flow.ps = replaceParticipant(flow.ps, next);
            flow.messages.push(
                textRef('battleLog.spellFx.abilityGranted', {
                    holder: holder.basicInfo.name,
                    ability: effect.ability.name,
                    spell: ability.name,
                })
            );
        }
    }
}

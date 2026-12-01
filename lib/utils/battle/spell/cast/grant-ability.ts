import { textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { Ability } from '@/lib/utils/abilities/schema';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { grantAbilitiesOf } from '@/lib/utils/battle/spell/cast/state';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';

interface GrantAbilityInput {
    flow: ActionFlow;
    effects: SpellEffect[];
    casterId: string;
    targetIds: string[];
    ability: ResolvedAbility;
    saveDc: number | undefined;
    round: number;
    optionIndex?: number;
}

const withCasterDc = (a: Ability, dc: number | undefined): Ability =>
    dc !== undefined && a.save ? { ...a, save: { ...a.save, dc } } : a;

export function applyGrantAbilities({
    flow,
    effects,
    casterId,
    targetIds,
    ability,
    saveDc,
    round,
    optionIndex,
}: GrantAbilityInput): void {
    for (const { effect, slot } of grantAbilitiesOf(effects, optionIndex)) {
        const holders = effect.target === 'self' ? [casterId] : targetIds;

        const timedKey = `${ability.key}#${slot}@${casterId}`;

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

            const next = upsertTimedEffect(
                holder,
                {
                    timedKey,
                    name: ability.name,
                    type: effect.saveEnds || effect.markers ? 'debuff' : 'buff',
                    rounds: effect.duration.rounds,
                    stackable: false,
                    ...(effect.saveEnds &&
                        saveDc !== undefined && {
                            saveEnds: {
                                ability: effect.saveEnds.ability,
                                dc: saveDc,
                            },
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

import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    castFormulaContext,
    freezeCastValues,
} from '@/lib/utils/abilities/engine/core/formula/cast-values';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import { linkAnchor } from '@/lib/utils/abilities/registry/effects/linked-condition';
import type { Ability, StaticEffect } from '@/lib/utils/abilities/schema';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { syncGrantedAttacks } from '@/lib/utils/battle/participant/sources/granted-attacks';
import { grantAbilitiesOf } from '@/lib/utils/battle/spell/cast/effect-queries';
import { freezeSpellRoll } from '@/lib/utils/battle/spell/cast/grants/freeze-spell-roll';
import type { Outcome } from '@/lib/utils/battle/spell/cast/state';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { ActiveEffect } from '@/types/battle';

interface GrantAbilityInput {
    flow: ActionFlow;
    effects: SpellEffect[];
    casterId: string;
    targetIds: string[];
    outcomes?: ReadonlyMap<string, Outcome>;
    ability: ResolvedAbility;
    castId: string;
    saveDc: number | undefined;
    round: number;
    optionIndex?: number;
    castSl?: number;
    spellDice?: string;
}

export const withCasterDc = (a: Ability, dc: number | undefined): Ability =>
    dc !== undefined && a.save ? { ...a, save: { ...a.save, dc } } : a;

const saveEndsAt = (
    ability: NonNullable<ActiveEffect['saveEnds']>['ability'] | undefined,
    dc: number | undefined
): Pick<ActiveEffect, 'saveEnds'> =>
    ability && dc !== undefined
        ? { saveEnds: { ability, dc, vsSpell: true } }
        : {};

export function applyGrantAbilities({
    flow,
    effects,
    casterId,
    targetIds,
    outcomes,
    ability,
    castId,
    saveDc,
    round,
    optionIndex,
    castSl,
    spellDice,
}: GrantAbilityInput): void {
    const affected = targetIds.filter((id) => {
        const o = outcomes?.get(id);

        return !o || (!o.skip && !o.negateEffects);
    });

    const failed = affected.filter((id) => !outcomes?.get(id)?.save?.success);

    for (const { effect, slot } of grantAbilitiesOf(effects, optionIndex)) {
        const holders =
            effect.target === 'self'
                ? effect.onSuccess && affected.length === 0
                    ? []
                    : [casterId]
                : effect.saveEnds
                  ? failed
                  : affected;

        const timedKey = `${ability.key}#${slot}@${casterId}`;

        const rounds = durationRounds(
            effect.duration,
            findParticipant(flow.ps, casterId),
            flow.ctx.rng
        );

        const caster = findParticipant(flow.ps, casterId);

        const frozen = caster
            ? castFormulaContext(caster, castSl ?? 0)
            : undefined;

        const frozenAbility = freezeSpellRoll(
            frozen ? freezeCastValues(effect.ability, frozen) : effect.ability,
            spellDice
        );

        const frozenModifiers =
            frozen && effect.modifiers
                ? freezeCastValues(effect.modifiers, frozen)
                : effect.modifiers;

        const granted: ResolvedAbility = {
            ...withCasterDc(
                frozenAbility,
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

            const anchor = linkAnchor(
                effect.linkedToCondition,
                holder,
                ability.key,
                casterId
            );

            if (anchor === null) continue;

            const attacks = ruleSystemOf(
                flow.ctx.rules
            ).traits?.grantedAttacks?.([granted], holder, flow.ctx.rules);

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
                    ...(anchor && { linkedTo: anchor }),
                    ...saveEndsAt(effect.saveEnds?.ability, saveDc),
                    ...(frozenModifiers && {
                        abilityEffects: frozenModifiers.map(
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
                    ...(attacks?.length && { grantedAttacks: attacks }),
                    granted: {
                        abilities: [granted],
                        casterId,
                        castId,
                        ...(effect.consumeOnUse && { consumeOnUse: true }),
                    },
                },
                round
            );

            flow.ps = replaceParticipant(flow.ps, syncGrantedAttacks(next));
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

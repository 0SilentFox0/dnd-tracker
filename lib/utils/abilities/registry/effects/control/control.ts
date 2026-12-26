import { ParticipantSourceType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import { immuneTo } from '@/lib/utils/abilities/registry/effects/each';
import { linkAnchor } from '@/lib/utils/abilities/registry/effects/linked-condition';
import type {
    EffectApplyInput,
    EffectApplyResult,
} from '@/lib/utils/abilities/registry/effects/types';
import type { Effect } from '@/lib/utils/abilities/schema';
import { durationOf, seg, type Segment } from '@/lib/utils/abilities/segments';
import { durationRef } from '@/lib/utils/duration/format';
import type { LogLine } from '@/types/text';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

export function applyBerserk(
    input: EffectApplyInput<Of<'berserk'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const t = findParticipant(ps, id);

        if (!t || !isActive(t)) continue;

        if (
            t.basicInfo.sourceType === ParticipantSourceType.CHARACTER &&
            !effect.affectsHeroes
        ) {
            messages.push(
                textRef('abilityText.log.notOnHeroes', {
                    ability: abilityLabel(ability),
                    target: t.basicInfo.name,
                })
            );
            continue;
        }

        if (immuneTo(ps, id, 'berserk')) {
            messages.push(
                textRef('abilityText.log.immune', {
                    ability: abilityLabel(ability),
                    target: t.basicInfo.name,
                })
            );
            continue;
        }

        ps = replaceParticipant(
            ps,
            upsertTimedEffect(
                t,
                {
                    timedKey: `${ability.key}#${input.effectIndex}`,
                    source: effectSource(owner, ability),
                    name: ability.name,
                    type: 'condition',
                    rounds: roundsTotal,
                    stackable: false,
                    effects: [
                        { type: 'berserk', value: effect.damageBonusPercent },
                    ],
                },
                ctx.round
            )
        );
        messages.push(
            textRef('abilityText.log.berserk', {
                ability: abilityLabel(ability),
                target: t.basicInfo.name,
                rounds: durationRef(roundsTotal),
            })
        );
    }

    return { participants: ps, messages };
}

export function applyCharm(
    input: EffectApplyInput<Of<'charm'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    if (!owner) return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const t = findParticipant(ps, id);

        if (!t || !isActive(t)) continue;

        if (
            t.basicInfo.sourceType === ParticipantSourceType.CHARACTER &&
            !effect.affectsHeroes
        ) {
            messages.push(
                textRef('abilityText.log.notOnHeroes', {
                    ability: abilityLabel(ability),
                    target: t.basicInfo.name,
                })
            );
            continue;
        }

        if (immuneTo(ps, id, 'charm') || immuneTo(ps, id, 'charmed')) {
            messages.push(
                textRef('abilityText.log.immune', {
                    ability: abilityLabel(ability),
                    target: t.basicInfo.name,
                })
            );
            continue;
        }

        if (
            t.basicInfo.side === owner.basicInfo.side ||
            t.battleData.activeEffects.some((e) => e.charmOrigin)
        )
            continue;

        const linkedTo = linkAnchor(
            effect.linkedToCondition,
            t,
            ability.key,
            input.ownerId
        );

        if (linkedTo === null) continue;

        const charmed = upsertTimedEffect(
            t,
            {
                timedKey: `${ability.key}#${input.effectIndex}`,
                source: effectSource(owner, ability),
                name: ability.name,
                type: 'condition',
                rounds: roundsTotal,
                stackable: false,
                ...(linkedTo && { linkedTo }),
                effects: [{ type: 'charm', value: 1 }],
                charmOrigin: {
                    side: t.basicInfo.side,
                    controlledBy: t.basicInfo.controlledBy,
                },
            },
            ctx.round
        );

        ps = replaceParticipant(ps, {
            ...charmed,
            basicInfo: {
                ...charmed.basicInfo,
                side: owner.basicInfo.side,
                controlledBy: owner.basicInfo.controlledBy,
            },
        });
        messages.push(
            textRef('abilityText.log.charm', {
                ability: abilityLabel(ability),
                target: t.basicInfo.name,
                owner: owner.basicInfo.name,
                rounds: durationRef(roundsTotal),
            })
        );
    }

    return { participants: ps, messages };
}

export const describeBerserk = (e: Of<'berserk'>): Segment[] => [
    seg('summary.effects.berserk', {
        percent: e.damageBonusPercent,
        rounds: durationOf(e.duration),
    }),
];

export const describeCharm = (e: Of<'charm'>): Segment[] => [
    seg('summary.effects.charm', { rounds: durationOf(e.duration) }),
];

import type { EffectApplyInput, EffectApplyResult } from './types';

import { CombatStatus, ParticipantSourceType } from '@/lib/constants/battle';
import { SUMMON_COUNT_BOUNDS } from '@/lib/constants/spells/spells';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { castValueOr } from '@/lib/utils/abilities/engine/core/formula/cast-values';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import {
    findParticipant,
    participantNames,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { effectSource } from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { castLabel } from '@/lib/utils/abilities/schema/cast-value-guard';
import { durationSeg, seg, type Segment } from '@/lib/utils/abilities/segments';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { spellAttackBonus } from '@/lib/utils/battle/spell/numbers/power';
import { spellSaveDc } from '@/lib/utils/battle/spell/numbers/save-dc';
import { resolveSummonScaling } from '@/lib/utils/battle/summon/scaling';
import type { LogLine } from '@/types/text';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

function summonCount(
    effect: Of<'summon'>,
    owner: ReturnType<typeof findParticipant>
): number {
    const { count = 1 } = effect;

    if (typeof count === 'number') return count;

    return owner
        ? castValueOr(count, owner, SUMMON_COUNT_BOUNDS)
        : SUMMON_COUNT_BOUNDS[0];
}

export function applySummon(
    input: EffectApplyInput<Of<'summon'>>
): EffectApplyResult {
    const { effect, ownerId, ability } = input;

    const owner = findParticipant(input.participants, ownerId);

    const casterLevel = owner?.abilities.level;

    const spellId =
        input.event.type === 'spellCast' ? input.event.spellId : undefined;

    const scaling =
        effect.scaling && owner
            ? resolveSummonScaling(effect.scaling, {
                  caster: owner,
                  slotLevel:
                      input.event.type === 'spellCast'
                          ? (input.event.castLevel ?? input.event.level ?? 0)
                          : 0,
                  spellLevel:
                      input.event.type === 'spellCast'
                          ? (input.event.level ?? 0)
                          : 0,
                  spellDc: spellSaveDc(input.ctx.rules, owner) ?? 10,
                  spellAttack: spellAttackBonus(owner, input.ctx.rules),
              })
            : undefined;

    const expiresRound =
        effect.duration && spellId
            ? input.ctx.round +
              durationRounds(effect.duration, owner, input.ctx.rng)
            : undefined;

    const base = {
                ownerId,
                group: effect.group,
                tier: effect.tier,
                unitId: effect.unitId,
                count: summonCount(effect, owner),
                casterLevel,
                spellId,
                ...(scaling && { scaling }),
                ...(expiresRound !== undefined && { expiresRound }),
                ...(effect.startCondition && {
                    startCondition: {
                        key: effect.startCondition,
                        source: effectSource(owner, ability),
                        sourceName: ability.name,
                    },
                }),
                ...(effect.endsWithCaster && { endsWithCaster: true as const }),
    };

    const targetIds =
        effect.at === 'target' && input.event.type === 'spellCast'
            ? (input.event.targetIds ?? [])
            : [];

    return {
        participants: input.participants,
        messages: [],
        summons:
            effect.at === 'target'
                ? targetIds.map((atTargetId) => ({ ...base, atTargetId }))
                : [base],
    };
}

export const describeSummon = (e: Of<'summon'>): Segment[] => {
    const extra = {
        hasDuration: e.duration ? 'yes' : 'no',
        rounds: e.duration ? durationSeg(e.duration.rounds) : '',
        hasScaling: e.scaling && Object.keys(e.scaling).length ? 'yes' : 'no',
    };

    return [
        e.unitId
            ? seg('summary.effects.summonUnit', {
                  count: castLabel(e.count ?? 1),
                  ...extra,
              })
            : seg('summary.effects.summonGroup', {
                  count: castLabel(e.count ?? 1),
                  group: e.group ?? '',
                  tier: e.tier ?? '',
                  ...extra,
              }),
    ];
};

export function applyRaiseDead(
    input: EffectApplyInput<Of<'raiseDead'>>
): EffectApplyResult {
    const { effect, ability, ownerId } = input;

    const owner = findParticipant(input.participants, ownerId);

    let ps = input.participants;

    const raised: string[] = [];

    const refused: string[] = [];

    for (const id of input.targetIds) {
        const p = findParticipant(ps, id);

        const eligible =
            !!owner &&
            !!p &&
            p.combatStats.status !== CombatStatus.ACTIVE &&
            p.basicInfo.sourceType === ParticipantSourceType.UNIT;

        if (!eligible) {
            refused.push(id);
            continue;
        }

        ps = updateParticipant(ps, id, (corpse) => {
            const t = removeEffects(corpse, () => true).participant;

            return {
                ...t,
                basicInfo: {
                    ...t.basicInfo,
                    side: owner.basicInfo.side,
                    controlledBy: owner.basicInfo.controlledBy,
                },
                combatStats: {
                    ...t.combatStats,
                    status: CombatStatus.ACTIVE,
                    currentHp: Math.max(
                        1,
                        Math.floor((t.combatStats.maxHp * effect.hpPercent) / 100)
                    ),
                },
                battleData: {
                    ...t.battleData,
                    summonedBy: ownerId,
                },
                actionFlags: {
                    hasUsedAction: false,
                    hasUsedBonusAction: false,
                    hasUsedReaction: false,
                    hasExtraTurn: false,
                },
            };
        });
        raised.push(id);
    }

    if (raised.length) ps = applyBakedAuras(ps, new Set(raised));

    const messages: LogLine[] = raised.length
        ? [
              textRef('abilityText.log.raisedDead', {
                  ability: abilityLabel(ability),
                  target: participantNames(ps, raised),
                  percent: effect.hpPercent,
              }),
          ]
        : [];

    if (refused.length)
        messages.push(
            textRef('abilityText.log.raiseRefused', {
                ability: abilityLabel(ability),
                target: participantNames(ps, refused),
            })
        );

    return { participants: ps, messages };
}

export const describeRaiseDead = (e: Of<'raiseDead'>): Segment[] => [
    seg('summary.effects.raiseDead', { percent: e.hpPercent }),
];

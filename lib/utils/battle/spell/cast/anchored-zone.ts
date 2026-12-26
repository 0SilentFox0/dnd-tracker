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
import type { CastValue } from '@/lib/utils/abilities/schema/cast-value';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { anchoredZonesOf } from '@/lib/utils/battle/spell/cast/effect-queries';
import { clamp } from '@/lib/utils/common/clamp';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

const MIN_RADIUS = 5;

const MAX_RADIUS = 60;

interface AnchoredZoneInput {
    flow: ActionFlow;
    effects: SpellEffect[];
    casterId: string;
    targetIds: string[];
    ability: ResolvedAbility;
    spellId: string;
    saveDc: number | undefined;
    dice?: string;
    round: number;
    castSl?: number;
}

function radiusOf(
    radius: CastValue,
    caster: BattleParticipant | undefined,
    sl: number
): number {
    if (typeof radius === 'number') return radius;

    const n = caster
        ? freezeCastValues(radius, castFormulaContext(caster, sl))
        : MIN_RADIUS;

    return clamp(Number(n), MIN_RADIUS, MAX_RADIUS);
}

export function applyAnchoredZones({
    flow,
    effects,
    casterId,
    targetIds,
    ability,
    spellId,
    saveDc,
    dice,
    round,
    castSl,
}: AnchoredZoneInput): void {
    const caster = findParticipant(flow.ps, casterId);

    for (const { effect, index } of anchoredZonesOf(effects)) {
        const radiusFeet = radiusOf(effect.radiusFeet, caster, castSl ?? 0);

        const rounds = durationRounds(
            effect.duration,
            findParticipant(flow.ps, casterId),
            flow.ctx.rng
        );

        for (const id of targetIds) {
            const holder = findParticipant(flow.ps, id);

            if (!holder) continue;

            const next = upsertTimedEffect(
                holder,
                {
                    timedKey: `${ability.key}#${index}@${casterId}`,
                    name: ability.name,
                    type: 'buff',
                    rounds,
                    stackable: false,
                    source: effectSource(
                        findParticipant(flow.ps, casterId),
                        ability
                    ),
                    anchoredZone: {
                        casterId,
                        spellId,
                        spellName: ability.name,
                        ...(saveDc !== undefined && { dc: saveDc }),
                        ...(dice && { dice }),
                        radiusFeet,
                        side: effect.side,
                        ...(effect.excludeBearer && { excludeBearer: true }),
                        ...(effect.onEnter && { onEnter: effect.onEnter }),
                        ...(effect.onTurnStart && {
                            onTurnStart: effect.onTurnStart,
                        }),
                        ...(effect.onTurnEnd && {
                            onTurnEnd: effect.onTurnEnd,
                        }),
                        ...(effect.suppress && { suppress: effect.suppress }),
                        ...(effect.endsWhenStartOutside && {
                            endsWhenStartOutside: true,
                        }),
                    },
                },
                round
            );

            flow.ps = replaceParticipant(flow.ps, next);
            flow.messages.push(
                textRef('battleLog.spellFx.anchoredAura', {
                    holder: holder.basicInfo.name,
                    ability: ability.name,
                    radius: radiusFeet,
                })
            );
        }
    }
}

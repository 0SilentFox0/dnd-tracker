import { textRef } from '@/lib/i18n/translate/text-ref';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { castGrantKey } from '@/lib/utils/battle/cast-tags';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { grantCastsOf } from '@/lib/utils/battle/spell/cast/effect-queries';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { durationRef } from '@/lib/utils/duration/format';
import { castPoolKey } from '@/lib/utils/items/pools';
import { cantripTier } from '@/lib/utils/spells/model/dice';
import type {
    InlineCast,
    SpellDefinition,
    SpellEffect,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant, SpellGrant } from '@/types/battle';

interface GrantCastInput {
    flow: ActionFlow;
    effects: SpellEffect[];
    casterId: string;
    targetIds: string[];
    spell: Pick<CastableSpell, 'id' | 'name' | 'definition'>;
    castId: string;
    round: number;
    concentrationOf?: SpellGrant['concentrationOf'];
    optionIndex?: number;
    upcastSteps?: number;
    casterLevel?: number;
}

/** A repeat of the spell's own dice grows by the slot as the first strike does, unless it names its own growth */
const ownGrowth = (cast: InlineCast, own: SpellDefinition): number =>
    cast.dice === own.dice && cast.dieSides === own.dieSides
        ? (own.upcastDice ?? 0)
        : 0;

function scaledInline(
    cast: InlineCast,
    own: SpellDefinition,
    steps: number,
    casterLevel: number
): InlineCast {
    const {
        upcastDice = ownGrowth(cast, own),
        cantripScaling,
        ...rest
    } = cast;

    const dice = cantripScaling
        ? cast.dice * cantripTier(casterLevel)
        : cast.dice + upcastDice * steps;

    return dice === cast.dice ? cast : { ...rest, dice };
}

export function withGrant(
    p: BattleParticipant,
    grant: SpellGrant,
    pool?: { key: string; label: string; max: number }
): BattleParticipant {
    const kept = (p.spellcasting.grants ?? []).filter(
        (g) => g.key !== grant.key
    );

    return {
        ...p,
        spellcasting: { ...p.spellcasting, grants: [...kept, grant] },
        ...(pool && {
            battleData: {
                ...p.battleData,
                pools: {
                    ...p.battleData.pools,
                    [pool.key]: {
                        label: pool.label,
                        max: pool.max,
                        rest: null,
                    },
                },
            },
        }),
    };
}

export function applyGrantCasts({
    flow,
    effects,
    casterId,
    targetIds,
    spell,
    castId,
    round,
    concentrationOf,
    optionIndex,
    upcastSteps = 0,
    casterLevel = 1,
}: GrantCastInput): void {
    for (const { effect, index } of grantCastsOf(effects, optionIndex)) {
        const holders =
            effect.target === 'eventTarget' ? targetIds : [casterId];

        const poolKey = castPoolKey(castId, index);

        const rounds = durationRounds(
            effect.duration,
            findParticipant(flow.ps, casterId),
            flow.ctx.rng
        );

        const grant: SpellGrant = {
            spellId: spell.id,
            key: castGrantKey(castId, index),
            label: effect.label,
            inline: scaledInline(
                effect.cast,
                spell.definition,
                upcastSteps,
                casterLevel
            ),
            ...(effect.cost === 'movement'
                ? { noAction: true as const, moveFeet: effect.moveFeet ?? 5 }
                : { castCost: effect.cost }),
            expiresRound: round + rounds,
            ...(effect.uses && { pool: poolKey, cost: 1 }),
            ...(!effect.uses && { cost: 0 }),
            ...(concentrationOf && { concentrationOf }),
        };

        for (const id of holders) {
            const holder = findParticipant(flow.ps, id);

            if (!holder) continue;

            flow.ps = replaceParticipant(
                flow.ps,
                withGrant(
                    holder,
                    grant,
                    effect.uses
                        ? {
                              key: poolKey,
                              label: effect.label,
                              max: effect.uses,
                          }
                        : undefined
                )
            );
            flow.messages.push(
                textRef('battleLog.spellFx.grantCast', {
                    holder: holder.basicInfo.name,
                    label: effect.label,
                    rounds: durationRef(rounds),
                })
            );
        }
    }
}

import type { EffectApplyInput, EffectApplyResult } from './types';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import type { Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import { savesOf } from '@/lib/utils/battle/saves/access';
import { absentSaveLine } from '@/lib/utils/battle/saves/none';
import { spellSaveDc } from '@/lib/utils/battle/spell/numbers/save-dc';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { LogLine } from '@/types/text';

type BreakConcentration = Extract<Effect, { kind: 'breakConcentration' }>;

export const describeBreakConcentration = (
    e: BreakConcentration
): Segment[] => [
    seg('summary.effects.breakConcentration', {
        hasSave: e.save ? 'yes' : 'no',
        ability: e.save?.ability.toUpperCase() ?? '',
    }),
];

export function applyBreakConcentration(
    input: EffectApplyInput<BreakConcentration>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    const sustain = ruleSystemOf(ctx.rules).magic.sustain;

    let ps = input.participants;

    const messages: LogLine[] = [];

    const owner = findParticipant(ps, input.ownerId);

    for (const id of input.targetIds) {
        const target = findParticipant(ps, id);

        if (!target || !sustain.holding(target)) continue;

        if (effect.save) {
            const dc =
                ability.save?.dc ??
                (owner ? spellSaveDc(ctx.rules, owner) : undefined) ??
                10;

            const saves = savesOf(ctx.rules);

            if (saves.absent) {
                messages.push(absentSaveLine(target, ability.name));
                continue;
            }

            const roll = saves.roll({
                target,
                ability: effect.save.ability,
                dc,
                participants: ps,
                rules: ctx.rules,
                rng: ctx.rng,
                vsSpell: true,
                source: {
                    creatureType: owner?.abilities.creatureType,
                    conditions: [],
                },
                round: ctx.round,
                map: ctx.map,
            });

            const resisted = saves.resolve(target, roll);

            if (resisted.message) {
                ps = replaceParticipant(ps, resisted.participant);
                messages.push(resisted.message);
            }

            ps = applyRollUses(ps, roll.uses, ctx.round);

            if (roll.rollModLines) messages.push(...roll.rollModLines);

            messages.push(
                textRef('abilityText.log.initialSave', {
                    name: ability.name,
                    target: target.basicInfo.name,
                    ability: effect.save.ability.toUpperCase(),
                    total: roll.total,
                    dc,
                    ...(owner && { dcOf: owner.basicInfo.id }),
                    success: String(resisted.result.success),
                })
            );

            if (resisted.result.success) continue;
        }

        const dropped = sustain.drop(
            ps,
            id,
            textRef('abilityText.log.concentrationBroken', {
                ability: abilityLabel(ability),
            })
        );

        ps = dropped.participants;
        messages.push(...dropped.messages);
    }

    return { participants: ps, messages };
}

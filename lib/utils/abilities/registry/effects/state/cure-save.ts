import { textRef } from '@/lib/i18n/translate/text-ref';
import type { EffectApplyInput } from '@/lib/utils/abilities/registry/effects/types';
import { effectName } from '@/lib/utils/battle/common/terms';
import { savesOf } from '@/lib/utils/battle/saves/access';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

/** Effects that carry `cureSave` stay when the holder fails the save; a system without saves lets the cure through. */
export function failedCureSaves(
    p: BattleParticipant,
    input: Pick<EffectApplyInput, 'participants' | 'ctx'>,
    targeted: (e: ActiveEffect) => boolean
): { kept: Set<string>; messages: LogLine[] } {
    const kept = new Set<string>();

    const messages: LogLine[] = [];

    const { ctx } = input;

    for (const e of p.battleData.activeEffects) {
        if (!e.cureSave || !targeted(e)) continue;

        const r = savesOf(ctx.rules).roll({
            target: p,
            ability: e.cureSave.ability,
            dc: e.cureSave.dc,
            participants: input.participants,
            rules: ctx.rules,
            rng: ctx.rng,
            round: ctx.round,
            vsSpell: !!e.saveEnds?.vsSpell,
            source: {
                creatureType: input.participants.find(
                    (o) => o.basicInfo.id === e.source?.participantId
                )?.abilities.creatureType,
                conditions: e.effects.map((m) => m.type),
            },
        });

        if (r.success) continue;

        kept.add(e.id);
        messages.push(
            textRef('abilityText.log.cureSaveFailed', {
                target: p.basicInfo.name,
                effect: effectName(e),
                total: r.total,
                dc: e.cureSave.dc,
                ...(e.source && { dcOf: e.source.participantId }),
            })
        );
    }

    return { kept, messages };
}

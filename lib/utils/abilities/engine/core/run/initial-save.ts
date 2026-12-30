import { conditionKeysOf } from './condition-keys';
import { saveResolvedEvent } from './event-builders';
import { applyRollUses } from './usage';

import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type { AbilityRunContext } from '@/lib/utils/abilities/engine/core/types';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { savesOf } from '@/lib/utils/battle/saves/access';
import { effectCover } from '@/lib/utils/battle/saves/cover';
import { absentSaveLine } from '@/lib/utils/battle/saves/none';
import { saveVerdict } from '@/lib/utils/battle/saves/verdict';
import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export interface InitialSaveResult {
    failed: Set<string>;
    participants: BattleParticipant[];
    messages: LogLine[];
    events: AbilityEvent[];
}

/** One save per non-owner target; a target that succeeds is left out of `failed` */
export function rollInitialSaves(
    ability: ResolvedAbility,
    ownerId: string,
    targetIds: string[],
    participants: BattleParticipant[],
    ctx: AbilityRunContext
): InitialSaveResult {
    const failed = new Set<string>();

    const messages: LogLine[] = [];

    const events: AbilityEvent[] = [];

    let ps = participants;

    const save = ability.save;

    const owner = findParticipant(ps, ownerId);

    if (!save || !owner) return { failed, participants: ps, messages, events };

    const saves = savesOf(ctx.rules);

    for (const id of new Set(targetIds)) {
        if (id === ownerId) continue;

        const target = findParticipant(ps, id);

        if (!target) continue;

        if (saves.absent) {
            messages.push(absentSaveLine(target, ability.name));
            continue;
        }

        const roll = saves.roll({
            target,
            ability: save.ability,
            dc: save.dc,
            participants: ps,
            rules: ctx.rules,
            rng: ctx.rng,
            cover: effectCover(ctx, owner, target),
            vsSpell: false,
            source: {
                creatureType: owner.abilities.creatureType,
                conditions: conditionKeysOf(ability.effects),
            },
            round: ctx.round,
            map: ctx.map,
        });

        const resisted = isHostile(ctx.map, owner, target)
            ? saves.resolve(target, roll)
            : { result: roll, participant: target, message: null };

        if (resisted.message) {
            ps = replaceParticipant(ps, resisted.participant);
            messages.push(resisted.message);
        }

        ps = applyRollUses(ps, roll.uses, ctx.round);

        if (roll.rollModLines) messages.push(...roll.rollModLines);

        const { success, degree } = saveVerdict({
            result: resisted.result,
            dc: save.dc,
            onSuccess: 'none',
            evasive: false,
            turned: !roll.success && resisted.result.success,
            target: resisted.participant,
            rules: ctx.rules,
        });

        messages.push(
            textRef('abilityText.log.initialSave', {
                name: ability.name,
                target: target.basicInfo.name,
                ability: save.ability.toUpperCase(),
                total: roll.total,
                dc: save.dc,
                dcOf: ownerId,
                success: String(success),
            })
        );

        events.push(
            saveResolvedEvent({
                actorId: ownerId,
                targetId: id,
                ability: save.ability,
                success,
                degree,
            })
        );

        if (!success) failed.add(id);
    }

    return { failed, participants: ps, messages, events };
}

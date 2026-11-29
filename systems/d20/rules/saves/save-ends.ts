import { resolveSave } from './legendary';
import { rollSave } from './roll-save';

import { textRef } from '@/lib/i18n/text-ref';
import { abilityRef, effectName } from '@/lib/utils/battle/common/terms';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import type {
    SaveEndsEntry,
    SaveEndsResult,
} from '@/lib/utils/battle/saves/types';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export function rollSaveEnds(
    p: BattleParticipant,
    participants: BattleParticipant[],
    rules: Ruleset,
    rng: () => number
): SaveEndsResult {
    const messages: LogLine[] = [];

    const results: SaveEndsEntry[] = [];

    const freed = new Set<string>();

    let current = p;

    for (const e of p.battleData.activeEffects) {
        if (!e.saveEnds) continue;

        const { ability, dc } = e.saveEnds;

        const rolled = rollSave({
            target: current,
            ability,
            dc,
            participants,
            rules,
            rng,
        });

        const { result, participant, message } = resolveSave(current, rolled);

        current = participant;

        const head = textRef('battleLog.saves.head', {
            name: p.basicInfo.name,
            ability: abilityRef(ability),
            total: rolled.total,
            dc,
        });

        messages.push(
            textRef(
                result.success
                    ? 'battleLog.saves.freed'
                    : 'battleLog.saves.kept',
                { head, effect: effectName(e) }
            )
        );

        if (message) messages.push(message);

        results.push({
            effectId: e.id,
            ability,
            success: result.success,
            ...(e.source && { sourceId: e.source.participantId }),
        });

        if (result.success) freed.add(e.id);
    }

    if (!freed.size) return { participant: current, messages, results };

    return {
        participant: removeEffects(current, (e) => freed.has(e.id)).participant,
        messages,
        results,
    };
}

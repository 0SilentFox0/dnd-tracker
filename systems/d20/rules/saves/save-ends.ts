import { resolveSave } from './legendary';
import { rollSave } from './roll-save';

import { textRef } from '@/lib/i18n/text-ref';
import { abilityRef, effectName } from '@/lib/utils/battle/common/terms';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import type {
    EffectEndsResult,
    SaveEndsEntry,
    SaveEndsResult,
} from '@/lib/utils/battle/saves/types';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

interface Rolled {
    participant: BattleParticipant;
    messages: LogLine[];
    entry: SaveEndsEntry;
}

function rollOne(
    current: BattleParticipant,
    e: ActiveEffect,
    saveEnds: NonNullable<ActiveEffect['saveEnds']>,
    participants: BattleParticipant[],
    rules: Ruleset,
    rng: () => number
): Rolled {
    const { ability, dc } = saveEnds;

    const rolled = rollSave({
        target: current,
        ability,
        dc,
        participants,
        rules,
        rng,
    });

    const { result, participant, message } = resolveSave(current, rolled);

    const head = textRef('battleLog.saves.head', {
        name: current.basicInfo.name,
        ability: abilityRef(ability),
        total: rolled.total,
        dc,
    });

    const messages: LogLine[] = [
        textRef(
            result.success ? 'battleLog.saves.freed' : 'battleLog.saves.kept',
            { head, effect: effectName(e) }
        ),
    ];

    if (message) messages.push(message);

    return {
        participant,
        messages,
        entry: {
            effectId: e.id,
            ability,
            success: result.success,
            ...(e.source && { sourceId: e.source.participantId }),
        },
    };
}

export function rollEffectEnds(
    p: BattleParticipant,
    effectId: string,
    participants: BattleParticipant[],
    rules: Ruleset,
    rng: () => number
): EffectEndsResult {
    const e = p.battleData.activeEffects.find((x) => x.id === effectId);

    if (!e?.saveEnds) return { participant: p, messages: [], success: null };

    const r = rollOne(p, e, e.saveEnds, participants, rules, rng);

    return {
        participant: r.entry.success
            ? removeEffects(r.participant, (x) => x.id === e.id).participant
            : r.participant,
        messages: r.messages,
        success: r.entry.success,
    };
}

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

        const r = rollOne(current, e, e.saveEnds, participants, rules, rng);

        current = r.participant;
        messages.push(...r.messages);
        results.push(r.entry);

        if (r.entry.success) freed.add(e.id);
    }

    if (!freed.size) return { participant: current, messages, results };

    return {
        participant: removeEffects(current, (e) => freed.has(e.id)).participant,
        messages,
        results,
    };
}

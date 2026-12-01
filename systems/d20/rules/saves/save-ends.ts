import { D20_CONDITION_SET } from '../conditions';
import { resolveSave } from './legendary';
import { rollSave } from './roll-save';

import { textRef } from '@/lib/i18n/text-ref';
import { withActiveEffects } from '@/lib/utils/abilities/engine/core/participants';
import { replaceParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { abilityRef, effectName } from '@/lib/utils/battle/common/terms';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { PERMANENT_ROUNDS } from '@/lib/utils/battle/conditions/set';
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
    head: LogLine;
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

    const messages: LogLine[] = [];

    if (!saveEnds.tally)
        messages.push(
            textRef(
                result.success
                    ? 'battleLog.saves.freed'
                    : 'battleLog.saves.kept',
                { head, effect: effectName(e) }
            )
        );

    if (message) messages.push(message);

    return {
        participant,
        messages,
        head,
        entry: {
            effectId: e.id,
            ability,
            success: result.success,
            ...(e.source && { sourceId: e.source.participantId }),
        },
    };
}

function settleTally(
    current: BattleParticipant,
    e: ActiveEffect,
    tally: NonNullable<NonNullable<ActiveEffect['saveEnds']>['tally']>,
    head: LogLine,
    success: boolean,
    participants: BattleParticipant[],
    rules: Ruleset,
    rng: () => number,
    round: number
): { participant: BattleParticipant; ended: boolean; messages: LogLine[] } {
    const prev = e.saveTally ?? { s: 0, f: 0 };

    const s = prev.s + (success ? 1 : 0);

    const f = prev.f + (success ? 0 : 1);

    const effect = effectName(e);

    const counts = {
        head,
        effect,
        s,
        f,
        successes: tally.successes,
        failures: tally.failures,
    };

    if (s >= tally.successes)
        return {
            participant: removeEffects(current, (x) => x.id === e.id)
                .participant,
            ended: true,
            messages: [textRef('battleLog.saves.tallyFreed', counts)],
        };

    if (f < tally.failures)
        return {
            participant: withActiveEffects(current, (list) =>
                list.map((x) =>
                    x.id === e.id ? { ...x, saveTally: { s, f } } : x
                )
            ),
            ended: false,
            messages: [textRef('battleLog.saves.tallyProgress', counts)],
        };

    let ps = replaceParticipant(
        participants,
        removeEffects(current, (x) => x.id === e.id).participant
    );

    const messages: LogLine[] = [textRef('battleLog.saves.tallyFailed', counts)];

    const before = new Set(
        ps
            .find((x) => x.basicInfo.id === current.basicInfo.id)
            ?.battleData.activeEffects.map((x) => x.id) ?? []
    );

    for (const { condition, rounds } of tally.onFail ?? []) {
        const applied = D20_CONDITION_SET.apply(ps, current.basicInfo.id, {
            key: condition,
            rounds: rounds ?? PERMANENT_ROUNDS,
            permanent: rounds === undefined,
            source: e.source,
            sourceName: effect,
            timedKey: `${e.abilityKey ?? e.id}:fail`,
            round,
            rules,
            rng,
        });

        ps = applied.participants;
        messages.push(...applied.messages);
    }

    if (e.concentrationOf || e.linkedTo)
        ps = ps.map((x) =>
            x.basicInfo.id === current.basicInfo.id
                ? withActiveEffects(x, (list) =>
                      list.map((f) =>
                          before.has(f.id)
                              ? f
                              : {
                                    ...f,
                                    ...(e.concentrationOf && {
                                        concentrationOf: e.concentrationOf,
                                    }),
                                    ...(e.linkedTo && { linkedTo: e.linkedTo }),
                                }
                      )
                  )
                : x
        );

    return {
        participant:
            ps.find((x) => x.basicInfo.id === current.basicInfo.id) ?? current,
        ended: true,
        messages,
    };
}

function settle(
    r: Rolled,
    e: ActiveEffect,
    participants: BattleParticipant[],
    rules: Ruleset,
    rng: () => number,
    round: number | undefined
): { participant: BattleParticipant; ended: boolean; messages: LogLine[] } {
    const tally = e.saveEnds?.tally;

    if (!tally)
        return {
            participant: r.participant,
            ended: false,
            messages: r.messages,
        };

    const t = settleTally(
        r.participant,
        e,
        tally,
        r.head,
        r.entry.success,
        participants,
        rules,
        rng,
        round ?? e.appliedAt.round
    );

    return {
        participant: t.participant,
        ended: t.ended,
        messages: [...r.messages, ...t.messages],
    };
}

export function rollEffectEnds(
    p: BattleParticipant,
    effectId: string,
    participants: BattleParticipant[],
    rules: Ruleset,
    rng: () => number,
    round?: number
): EffectEndsResult {
    const e = p.battleData.activeEffects.find((x) => x.id === effectId);

    if (!e?.saveEnds) return { participant: p, messages: [], success: null };

    const r = rollOne(p, e, e.saveEnds, participants, rules, rng);

    if (e.saveEnds.tally) {
        const t = settle(r, e, participants, rules, rng, round);

        return {
            participant: t.participant,
            messages: t.messages,
            success: t.ended && r.entry.success,
        };
    }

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
    rng: () => number,
    round?: number
): SaveEndsResult {
    const messages: LogLine[] = [];

    const results: SaveEndsEntry[] = [];

    const freed = new Set<string>();

    let current = p;

    for (const e of p.battleData.activeEffects) {
        if (!e.saveEnds) continue;

        const live = current.battleData.activeEffects.find(
            (x) => x.id === e.id
        );

        if (!live?.saveEnds) continue;

        const r = rollOne(current, live, live.saveEnds, participants, rules, rng);

        results.push(r.entry);

        if (live.saveEnds.tally) {
            const t = settle(r, live, participants, rules, rng, round);

            current = t.participant;
            messages.push(...t.messages);
            continue;
        }

        current = r.participant;
        messages.push(...r.messages);

        if (r.entry.success) freed.add(e.id);
    }

    if (!freed.size) return { participant: current, messages, results };

    return {
        participant: removeEffects(current, (e) => freed.has(e.id)).participant,
        messages,
        results,
    };
}

import { D20_CONDITION_SET } from '../conditions';
import { resolveSave } from './legendary';
import { rollSave } from './roll-save';

import { abilityRef, effectName } from '@/lib/utils/battle/common/terms';
import { applyRollUses, cellFeetOf, findParticipant, PERMANENT_ROUNDS, removeEffects, replaceParticipant, type RollModUse, type Ruleset, seesFrightSource, textRef, upsertTimedEffect, withActiveEffects, withSelf } from '@/lib/utils/battle/kit';
import type {
    EffectEndsResult,
    SaveEndsEntry,
    SaveEndsResult,
} from '@/lib/utils/battle/saves/types';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

interface Rolled {
    participant: BattleParticipant;
    messages: LogLine[];
    entry: SaveEndsEntry;
    head: LogLine;
    otherUses: RollModUse[];
}

function rollOne(
    current: BattleParticipant,
    e: ActiveEffect,
    saveEnds: NonNullable<ActiveEffect['saveEnds']>,
    participants: BattleParticipant[],
    rules: Ruleset,
    rng: () => number,
    round?: number
): Rolled {
    const { ability, dc } = saveEnds;

    const rolled = rollSave({
        target: current,
        ability,
        dc,
        participants,
        rules,
        rng,
        round,
        source: { conditions: e.effects.map((m) => m.type) },
    });

    const resolved = resolveSave(current, rolled);

    const { result, message } = resolved;

    const participant =
        applyRollUses([resolved.participant], rolled.uses, round ?? 0)[0];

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

    if (rolled.rollModLines) messages.push(...rolled.rollModLines);

    return {
        participant,
        messages,
        head,
        otherUses: (rolled.uses ?? []).filter(
            (u) => u.ownerId !== current.basicInfo.id
        ),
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

    const messages: LogLine[] = [
        textRef('battleLog.saves.tallyFailed', counts),
    ];

    const before = new Set(
        ps
            .find((x) => x.basicInfo.id === current.basicInfo.id)
            ?.battleData.activeEffects.map((x) => x.id) ?? []
    );

    for (const fail of tally.onFail ?? []) {
        if ('leaveMap' in fail) {
            const target = findParticipant(ps, current.basicInfo.id);

            if (!target) continue;

            const rounds = fail.rounds ?? PERMANENT_ROUNDS;

            ps = replaceParticipant(
                ps,
                upsertTimedEffect(
                    target,
                    {
                        timedKey: `${e.abilityKey ?? e.id}:banish`,
                        source: e.source,
                        name: e.name,
                        type: 'debuff',
                        rounds,
                        permanent: fail.rounds === undefined,
                        stackable: false,
                        offMap: { mode: 'banish' },
                    },
                    round
                )
            );

            messages.push(
                textRef('battleLog.saves.tallyBanished', {
                    target: target.basicInfo.name,
                    effect,
                })
            );

            continue;
        }

        const { condition, rounds } = fail;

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

    const r = rollOne(p, e, e.saveEnds, participants, rules, rng, round);

    if (e.saveEnds.tally) {
        const t = settle(r, e, participants, rules, rng, round);

        return {
            participant: t.participant,
            messages: t.messages,
            success: t.ended && r.entry.success,
            ...(r.otherUses.length && { uses: r.otherUses }),
        };
    }

    return {
        participant: r.entry.success
            ? removeEffects(r.participant, (x) => x.id === e.id).participant
            : r.participant,
        messages: r.messages,
        success: r.entry.success,
        ...(r.otherUses.length && { uses: r.otherUses }),
    };
}

/** Not rolled at turn end: waits for the bearer's action, a damage trigger, or for the bearer to lose sight of the source. */
function waitsOutsideTurnEnd(
    e: ActiveEffect,
    bearer: BattleParticipant,
    participants: BattleParticipant[],
    rules: Ruleset,
    map: BattleMapConfig | null | undefined
): boolean {
    const save = e.saveEnds;

    if (
        save?.by === 'action' ||
        save?.when === 'trigger' ||
        save?.when === 'sourceTurnStart'
    )
        return true;

    if (save?.when !== 'noSightOfSource' || !map) return false;

    const world = withSelf(participants, bearer);

    const source = e.source && findParticipant(world, e.source.participantId);

    return (
        !!source &&
        seesFrightSource(map, bearer, source, world, {
            cellFeet: cellFeetOf(rules),
        })
    );
}

export function rollSaveEnds(
    p: BattleParticipant,
    participants: BattleParticipant[],
    rules: Ruleset,
    rng: () => number,
    round?: number,
    map?: BattleMapConfig | null
): SaveEndsResult {
    const messages: LogLine[] = [];

    const results: SaveEndsEntry[] = [];

    const freed = new Set<string>();

    let current = p;

    let world = participants;

    const otherUses: RollModUse[] = [];

    for (const e of p.battleData.activeEffects) {
        if (!e.saveEnds) continue;

        const live = current.battleData.activeEffects.find(
            (x) => x.id === e.id
        );

        if (!live?.saveEnds) continue;

        if (waitsOutsideTurnEnd(live, current, world, rules, map)) continue;

        const r = rollOne(
            current,
            live,
            live.saveEnds,
            world,
            rules,
            rng,
            round
        );

        results.push(r.entry);

        world = applyRollUses(world, r.otherUses, round ?? 0);
        otherUses.push(...r.otherUses);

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

    const uses = otherUses.length ? { uses: otherUses } : {};

    if (!freed.size)
        return { participant: current, messages, results, ...uses };

    return {
        participant: removeEffects(current, (e) => freed.has(e.id)).participant,
        messages,
        results,
        ...uses,
    };
}

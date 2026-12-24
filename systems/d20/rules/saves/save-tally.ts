import { D20_CONDITION_SET } from '../conditions';

import { effectName } from '@/lib/utils/battle/common/terms';
import {
    findParticipant,
    PERMANENT_ROUNDS,
    removeEffects,
    replaceParticipant,
    type Ruleset,
    textRef,
    upsertTimedEffect,
    withActiveEffects,
} from '@/lib/utils/battle/kit';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

type Tally = NonNullable<NonNullable<ActiveEffect['saveEnds']>['tally']>;

type TallyFail = NonNullable<Tally['onFail']>[number];

interface TallyCtx {
    e: ActiveEffect;
    /** The creature that rolls */
    id: string;
    rules: Ruleset;
    rng: () => number;
    round: number;
}

/** One consequence of a lost tally: off the map, or a condition */
function applyTallyFail(
    ps: BattleParticipant[],
    fail: TallyFail,
    { e, id, rules, rng, round }: TallyCtx
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const { rounds } = fail;

    const effect = effectName(e);

    if (!('leaveMap' in fail))
        return D20_CONDITION_SET.apply(ps, id, {
            key: fail.condition,
            rounds: rounds ?? PERMANENT_ROUNDS,
            permanent: rounds === undefined,
            source: e.source,
            sourceName: effect,
            timedKey: `${e.abilityKey ?? e.id}:fail`,
            round,
            rules,
            rng,
        });

    const target = findParticipant(ps, id);

    if (!target) return { participants: ps, messages: [] };

    return {
        participants: replaceParticipant(
            ps,
            upsertTimedEffect(
                target,
                {
                    timedKey: `${e.abilityKey ?? e.id}:banish`,
                    source: e.source,
                    name: e.name,
                    type: 'debuff',
                    rounds: rounds ?? PERMANENT_ROUNDS,
                    permanent: rounds === undefined,
                    stackable: false,
                    offMap: { mode: 'banish' },
                },
                round
            )
        ),
        messages: [
            textRef('battleLog.saves.tallyBanished', {
                target: target.basicInfo.name,
                effect,
            }),
        ],
    };
}

/** What the lost tally laid on the target ends together with the spell that carried it */
function inheritLinks(
    p: BattleParticipant,
    { concentrationOf, linkedTo }: ActiveEffect,
    before: ReadonlySet<string>
): BattleParticipant {
    if (!concentrationOf && !linkedTo) return p;

    return withActiveEffects(p, (list) =>
        list.map((f) =>
            before.has(f.id)
                ? f
                : {
                      ...f,
                      ...(concentrationOf && { concentrationOf }),
                      ...(linkedTo && { linkedTo }),
                  }
        )
    );
}

export function settleTally(
    current: BattleParticipant,
    tally: Tally,
    head: LogLine,
    success: boolean,
    participants: BattleParticipant[],
    ctx: TallyCtx
): { participant: BattleParticipant; ended: boolean; messages: LogLine[] } {
    const { e, id } = ctx;

    const prev = e.saveTally ?? { s: 0, f: 0 };

    const s = prev.s + (success ? 1 : 0);

    const f = prev.f + (success ? 0 : 1);

    const counts = {
        head,
        effect: effectName(e),
        s,
        f,
        successes: tally.successes,
        failures: tally.failures,
    };

    const freed = () =>
        removeEffects(current, (x) => x.id === e.id).participant;

    if (s >= tally.successes)
        return {
            participant: freed(),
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

    let ps = replaceParticipant(participants, freed());

    const messages: LogLine[] = [
        textRef('battleLog.saves.tallyFailed', counts),
    ];

    const before = new Set(
        findParticipant(ps, id)?.battleData.activeEffects.map((x) => x.id)
    );

    for (const fail of tally.onFail ?? []) {
        const applied = applyTallyFail(ps, fail, ctx);

        ps = applied.participants;
        messages.push(...applied.messages);
    }

    const struck = findParticipant(ps, id);

    return {
        participant: struck ? inheritLinks(struck, e, before) : current,
        ended: true,
        messages,
    };
}

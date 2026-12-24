import { inPlay, type Ruleset, textRef } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import {
    editionOf,
    type EditionProfile,
    FEAR_REF,
    frightensUndead,
    isPsychImmune,
    isUndead,
    selfTest,
} from '@/systems/wfrp/rules/public';
import { fearTestBase } from '@/systems/wfrppsychology/rules/fear-test';
import { isFrenzied } from '@/systems/wfrppsychology/rules/frenzy';
import {
    type FearEntry,
    psychologyState,
    withPsychologyState,
} from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

interface FearRoundCtx {
    round: number;
    rng: Rng;
    edition: EditionProfile;
    messages: LogLine[];
}

/** Extended Test progress (p266): a success adds at least 1, a failure takes at least 1, a critical adds 5+, a fumble takes 5+ */
export const extendedStep = (
    outcome: 'critical' | 'success' | 'failure' | 'fumble',
    sl: number
): number =>
    outcome === 'critical'
        ? Math.max(5, sl)
        : outcome === 'success'
          ? Math.max(1, sl)
          : outcome === 'fumble'
            ? Math.min(-5, sl)
            : Math.min(-1, sl);

/** One Extended Psychology Test roll per round against the strongest unresolved Fear; the SL counts toward every source (p183) */
export function fearRound(
    ps: BattleParticipant[],
    testerId: string,
    ctx: FearRoundCtx,
    added: { id: string; rating: number }[] = []
): BattleParticipant[] {
    const tester = ps.find((p) => p.basicInfo.id === testerId);

    if (!tester) return ps;

    const entries: Record<string, FearEntry> = {
        ...psychologyState(tester).fear,
    };

    const rolledNow = Object.values(entries).some((e) => e.round >= ctx.round);

    for (const a of added)
        entries[a.id] ??= {
            rating: a.rating,
            sl: 0,
            round: rolledNow ? ctx.round : 0,
        };

    const due = Object.keys(entries).filter(
        (id) => entries[id].round < ctx.round
    );

    if (due.length === 0)
        return added.length
            ? ps.map((p) =>
                  p === tester ? withPsychologyState(p, { fear: entries }) : p
              )
            : ps;

    const topId = due.reduce((a, b) =>
        entries[b].rating > entries[a].rating ? b : a
    );

    const { t } = selfTest(
        tester,
        ctx.edition,
        ctx.rng,
        fearTestBase(tester, ps),
        undefined,
        FEAR_REF,
        ps
    );

    const gain = extendedStep(t.outcome, t.sl);

    const next: Record<string, FearEntry> = {
        ...entries,
        ...Object.fromEntries(
            due.map((id) => [
                id,
                {
                    ...entries[id],
                    sl: Math.max(0, entries[id].sl + gain),
                    round: ctx.round,
                },
            ])
        ),
    };

    const name = (id: string) =>
        ps.find((p) => p.basicInfo.id === id)?.basicInfo.name ?? id;

    const top = next[topId];

    ctx.messages.push(
        textRef(
            top.sl >= top.rating
                ? 'wfrpPsychology.log.fearOvercome'
                : 'wfrpPsychology.log.fearProgress',
            {
                name: tester.basicInfo.name,
                source: name(topId),
                value: top.rating,
                roll: t.roll,
                sl: t.sl,
                total: top.sl,
            }
        )
    );

    const left = Object.fromEntries(
        Object.entries(next).filter(([, e]) => e.sl < e.rating)
    );

    return ps.map((p) =>
        p === tester
            ? withPsychologyState(p, {
                  fear: Object.keys(left).length ? left : undefined,
              })
            : p
    );
}

/** Round start (canon5e): every afraid fighter rolls its Fear test again; gone sources stop counting */
export function wfrpFearRound(
    ps: BattleParticipant[],
    ctx: { round: number; rng: Rng; rules?: Ruleset }
): SystemConditionResult {
    const edition = editionOf(ctx.rules);

    if (edition.psychologyModel !== 'extended')
        return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    const live = new Set(ps.filter(inPlay).map((p) => p.basicInfo.id));

    let participants = ps;

    for (const p of ps) {
        const fear = psychologyState(p).fear;

        if (!fear || isFrenzied(p)) continue;

        const id = p.basicInfo.id;

        const kept = Object.fromEntries(
            Object.entries(fear).filter(([src]) => live.has(src))
        );

        const immune =
            isPsychImmune(ps, id, ctx.rules) &&
            !(
                isUndead(p) &&
                Object.keys(kept).every((src) => {
                    const source = ps.find((o) => o.basicInfo.id === src);

                    return !!source && frightensUndead(source);
                })
            );

        const cleared =
            !live.has(id) || immune || Object.keys(kept).length === 0;

        const cut = cleared ? undefined : kept;

        participants = participants.map((x) =>
            x === p ? withPsychologyState(x, { fear: cut }) : x
        );

        if (cut)
            participants = fearRound(participants, id, {
                round: ctx.round,
                rng: ctx.rng,
                edition,
                messages,
            });
    }

    return { participants, messages };
}

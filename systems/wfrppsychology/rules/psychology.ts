import { fearRound } from './fear-round';

import {
    dynamicTextRef,
    inPlay,
    isHostile,
    type Ruleset,
    textRef,
} from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import {
    applyWfrpCondition,
    EDITION_PROFILES,
    editionOf,
    type EditionProfile,
    frightensUndead,
    isPsychImmune,
    isSuccess,
    isUndead,
    PSYCHOLOGY_PASS_SL,
    type PsychologyKind,
    psychologyOf,
    resolvePercentileTest,
    selfSlMod,
    selfTestMod,
} from '@/systems/wfrp/rules/public';
import { fearRollMods } from '@/systems/wfrppsychology/rules/fear-mods';
import { fearTestBase } from '@/systems/wfrppsychology/rules/fear-test';
import { fearlessOf } from '@/systems/wfrppsychology/rules/fearless';
import { isFrenzied } from '@/systems/wfrppsychology/rules/frenzy';
import { hatesTarget } from '@/systems/wfrppsychology/rules/passions';
import {
    psychologyState,
    withPsychologyState,
} from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

interface Threat {
    kind: PsychologyKind;
    value: number;
    source: BattleParticipant;
}

function threatOf(source: BattleParticipant): Threat | null {
    const all = psychologyOf(source);

    const kind: PsychologyKind | null = all.some((x) => x.kind === 'terror')
        ? 'terror'
        : all.length > 0
          ? 'fear'
          : null;

    return kind
        ? {
              kind,
              value: Math.max(
                  ...all.filter((x) => x.kind === kind).map((x) => x.value)
              ),
              source,
          }
        : null;
}

const stronger = (a: Threat, b: Threat | null) =>
    !b ||
    (a.kind === 'terror'
        ? b.kind !== 'terror' || a.value > b.value
        : b.kind !== 'terror' && a.value > b.value);

interface PsychRun {
    ctx: Parameters<typeof wfrpPsychology>[1];
    edition: EditionProfile;
    extended: boolean;
    fresh: Set<string> | null;
    threats: Threat[];
    st: {
        participants: BattleParticipant[];
        messages: LogLine[];
        testerIds: string[];
    };
}

function pickThreat(
    tester: BattleParticipant,
    {
        ctx,
        extended,
        fresh,
        threats,
    }: Pick<PsychRun, 'ctx' | 'extended' | 'fresh' | 'threats'>
) {
    const isNew = !fresh || fresh.has(tester.basicInfo.id);

    const eligible = threats.filter(
        (t) =>
            isHostile(ctx.map, t.source, tester) &&
            !fearlessOf(tester, t.source) &&
            !(extended && t.kind === 'fear' && hatesTarget(tester, t.source)) &&
            (isNew || !!fresh?.has(t.source.basicInfo.id))
    );

    const top = eligible.reduce<Threat | null>(
        (best, t) => (stronger(t, best) ? t : best),
        null
    );

    const done = psychologyState(tester).psychologyTested ?? {};

    if (!top) return undefined;

    const pending = extended
        ? eligible.filter(
              (t) =>
                  !hatesTarget(tester, t.source) &&
                  !done[`fear:${t.source.basicInfo.id}`]
          )
        : [];

    const rollTerror = top.kind === 'terror' && top.value > (done.terror ?? 0);

    if (
        extended
            ? !rollTerror && pending.length === 0
            : top.value <= (done[top.kind] ?? 0)
    )
        return undefined;

    return { top, pending, rollTerror, done };
}

function testTester(
    tester: BattleParticipant,
    { ctx, edition, extended, fresh, threats, st }: PsychRun
): void {
    const pick = pickThreat(tester, { ctx, extended, fresh, threats });

    if (!pick) return;

    const { top, pending, rollTerror, done } = pick;

    st.testerIds.push(tester.basicInfo.id);

    const base = fearTestBase(tester, st.participants);

    const run = (
        kind: PsychologyKind
    ): { passed: boolean; sl: number; roll: number } => {
        const current = st.participants.find(
            (p) => p.basicInfo.id === tester.basicInfo.id
        );

        const model = extended ? edition : EDITION_PROFILES.legacy;

        const target = base + selfTestMod(current, 'test', model);

        const mods = fearRollMods(current, st.participants, extended);

        const t = resolvePercentileTest({
            target,
            rng: ctx.rng,
            mode: mods.mode,
            ...(extended && {
                slModel: model.slModel,
                slModifier: selfSlMod(current, model) + mods.slModifier,
            }),
        });

        const succeeded = isSuccess(t.outcome);

        const passed = extended
            ? succeeded
            : succeeded && t.sl >= PSYCHOLOGY_PASS_SL(top.value);

        st.messages.push(
            textRef(
                passed
                    ? 'wfrpPsychology.log.psychologyPass'
                    : 'wfrpPsychology.log.psychologyFail',
                {
                    name: tester.basicInfo.name,
                    source: top.source.basicInfo.name,
                    kind: dynamicTextRef(`wfrpPsychology.psychology.${kind}`),
                    value: top.value,
                    roll: t.roll,
                    target,
                    sl: t.sl,
                }
            )
        );

        return { passed, sl: t.sl, roll: t.roll };
    };

    const breakBy = (levels: number) => {
        const r = applyWfrpCondition(st.participants, tester.basicInfo.id, {
            rng: ctx.rng,
            key: 'broken',
            levels,
            round: ctx.round,
            sourceName: top.source.basicInfo.name,
            rules: ctx.rules,
        });

        st.participants = r.participants;
        st.messages.push(...r.messages);
    };

    if (extended) {
        if (rollTerror) {
            const terror = run('terror');

            if (!terror.passed)
                breakBy(top.value + Math.max(0, -terror.sl - 1));
        }

        st.participants = fearRound(
            st.participants,
            tester.basicInfo.id,
            { round: ctx.round, rng: ctx.rng, edition, messages: st.messages },
            pending.map((t) => ({
                id: t.source.basicInfo.id,
                rating: t.value,
            }))
        );
    } else if (top.kind === 'terror') {
        const terror = run('terror');

        if (!terror.passed) breakBy(1 + Math.max(0, -terror.sl));

        if (!run('fear').passed) breakBy(1);
    } else if (!run('fear').passed) breakBy(1);

    const tested = {
        ...done,
        [top.kind]: Math.max(done[top.kind] ?? 0, top.value),
        ...(top.kind === 'terror' && {
            fear: Math.max(done.fear ?? 0, top.value),
        }),
        ...Object.fromEntries(
            pending.map((t) => [`fear:${t.source.basicInfo.id}`, 1])
        ),
    };

    st.participants = st.participants.map((p) =>
        p.basicInfo.id === tester.basicInfo.id
            ? withPsychologyState(p, { psychologyTested: tested })
            : p
    );
}

export function wfrpPsychology(
    ps: BattleParticipant[],
    ctx: {
        round: number;
        rng: Rng;
        rules?: Ruleset;
        map?: BattleMapConfig | null;
        newcomerIds?: readonly string[];
    }
): SystemConditionResult & { testerIds: string[] } {
    const edition = editionOf(ctx.rules);

    const extended = edition.psychologyModel === 'extended';

    const fresh = ctx.newcomerIds ? new Set(ctx.newcomerIds) : null;

    const threats = ps.filter(inPlay).flatMap((p) => threatOf(p) ?? []);

    const st = {
        participants: ps,
        messages: [] as LogLine[],
        testerIds: [] as string[],
    };

    for (const tester of ps) {
        if (
            !inPlay(tester) ||
            psychologyOf(tester).length > 0 ||
            isFrenzied(tester)
        )
            continue;

        const immune = isPsychImmune(ps, tester.basicInfo.id, ctx.rules);

        const piercing = threats.filter((t) => frightensUndead(t.source));

        if (immune && (!isUndead(tester) || piercing.length === 0)) continue;

        testTester(tester, {
            ctx,
            edition,
            extended,
            fresh,
            threats: immune ? piercing : threats,
            st,
        });
    }

    return st;
}

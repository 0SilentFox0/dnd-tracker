import { hiddenNamesOf, scrubLogEntry } from './hidden-names';
import { bucketOfHp } from './hp-bucket';
import { type BattleKnowledge, resolveObservedTraits } from './knowledge';
import { withoutSecretNumbers } from './log-secrets';

import { ParticipantSide } from '@/lib/constants/battle';
import { lineKey } from '@/lib/i18n/translate/text-ref';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import type { ModeGuise } from '@/lib/utils/battle/modes/types';
import {
    controlledByDm,
    type DmIds,
} from '@/lib/utils/battle/participant/control/control-ownership';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf, systemKeyOf } from '@/lib/utils/rules/systems';
import type { BattleScene } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction, DamageStep } from '@/types/battle/actions';
import type { LogLine, TextArg } from '@/types/text';

export interface Viewer {
    userId: string | null;
    isDM: boolean;
    readOnly: boolean;
    canSeeEnemyHp: boolean;
    /** On the client of a DM only: a player's scene has 'dm' in place of these ids */
    dmUserIds?: DmIds;
}

export function canSeeExactStats(
    p: BattleParticipant,
    viewer: Viewer
): boolean {
    return (
        viewer.isDM ||
        viewer.canSeeEnemyHp ||
        p.basicInfo.side === ParticipantSide.ALLY
    );
}

export function canSeeEnemyHp(
    hero: BattleParticipant | null,
    order: BattleParticipant[]
): boolean {
    if (!hero) return false;

    return (
        findFlags(withSelf(order, hero), hero.basicInfo.id, 'seeEnemyHp')
            .length > 0
    );
}

export function alwaysSeesEnemyStats(
    order: BattleParticipant[],
    userId: string
): boolean {
    const mine = order.filter((p) => p.basicInfo.controlledBy === userId);

    return mine.length > 0 && mine.every((p) => canSeeEnemyHp(p, order));
}

export const playerViewerOf = (
    userId: string | null,
    participants: BattleParticipant[]
): Viewer => ({
    userId,
    isDM: false,
    readOnly: true,
    canSeeEnemyHp:
        userId !== null && alwaysSeesEnemyStats(participants, userId),
});

export function controlsNonAlly(
    order: BattleParticipant[],
    userId: string
): boolean {
    return order.some(
        (p) =>
            p.basicInfo.controlledBy === userId &&
            p.basicInfo.side !== ParticipantSide.ALLY
    );
}

type ViewedScene = Pick<
    BattleScene,
    'initiativeOrder' | 'pendingSummons' | 'redacted'
>;

/**
 * What the public delta lacks for `userId`: it is projected for a stranger, who sees only allies exactly.
 * 'own' - the viewer controls someone off the ally side or sees enemy stats: the answer to the own action has it.
 * 'everyone' - enemy stats open or close, also for participants no delta touches: only a GET has it.
 */
export function missingInPublicDelta(
    before: ViewedScene,
    after: ViewedScene,
    userId: string
): 'own' | 'everyone' | null {
    const [saw, sees] = [before, after].map((s) =>
        alwaysSeesEnemyStats(s.initiativeOrder, userId)
    );

    if (saw !== sees || (sees && before.redacted)) return 'everyone';

    const offSide = [before, after].some((s) =>
        controlsNonAlly(
            [...s.initiativeOrder, ...(s.pendingSummons ?? [])],
            userId
        )
    );

    return sees || offSide ? 'own' : null;
}

export const PLAYER_VIEWER: Viewer = {
    userId: null,
    isDM: false,
    readOnly: true,
    canSeeEnemyHp: false,
};

export interface RedactionCtx {
    participants: BattleParticipant[];
    rules: Ruleset;
    /** Cells of those the party does not see; unknown for past entries, which then keep no cell of an enemy's action */
    unseenCells?: ReadonlySet<string>;
    /** `secretAimsOf`: casts whose place the viewer must not learn, whoever's side the caster is on */
    secretAims?: (action: BattleAction) => boolean;
    /** Whom the reader takes for somebody else; `participants` are then already in disguise */
    guise?: Pick<ModeGuise, 'action'> | null;
}

/** Without the cell of an action aimed where the party sees nobody */
function withoutUnseenAim(
    e: BattleAction,
    viewer: Viewer,
    { participants, unseenCells, secretAims }: RedactionCtx
): BattleAction {
    const { aimCell, secretAim, ...actionDetails } = e.actionDetails ?? {};

    if (!aimCell) return e;

    if (secretAims ? secretAims(e) : secretAim)
        return { ...e, actionDetails };

    const actor = participants.find((p) => p.basicInfo.id === e.actorId);

    const ofDm = !!actor && controlledByDm(actor, viewer.dmUserIds ?? null);

    // the party knows what it aimed at: a missing cell would tell where the enemy stands
    if (actor?.basicInfo.side === ParticipantSide.ALLY && !ofDm) return e;

    const unseen = unseenCells
        ? unseenCells.has(cellKey(aimCell))
        : !actor || ofDm || !canSeeExactStats(actor, viewer);

    return unseen ? { ...e, actionDetails } : e;
}

const asReaderKnows = (e: BattleAction, viewer: Viewer, ctx: RedactionCtx) =>
    withoutUnseenAim(ctx.guise ? ctx.guise.action(e) : e, viewer, ctx);

function bucketedHpChanges(
    changes: BattleAction['hpChanges'],
    hidden: ReadonlySet<string>,
    participants: BattleParticipant[]
): BattleAction['hpChanges'] {
    if (!hidden.size) return changes;

    return (changes ?? []).map((h) => {
        if (!hidden.has(h.participantId)) return h;

        const p = participants.find((x) => x.basicInfo.id === h.participantId);

        return {
            ...h,
            oldHp: p ? bucketOfHp(p, h.oldHp) : 0,
            newHp: p ? bucketOfHp(p, h.newHp) : 0,
        };
    });
}

/** Hp changes and spell attacks with the numbers of the hidden ones cut */
function bucketedHits(
    e: BattleAction,
    hidden: ReadonlySet<string>,
    participants: BattleParticipant[]
) {
    const attacks = e.actionDetails?.spellAttacks;

    const hpChanges = bucketedHpChanges(e.hpChanges, hidden, participants);

    const spellAttacks = attacks?.map((a) => {
        if (!hidden.has(a.participantId)) return a;

        const { ac: _hiddenAc, ...open } = a;

        return open;
    });

    const numbersChanged =
        hpChanges !== e.hpChanges ||
        (!!spellAttacks && spellAttacks.some((a, i) => a !== attacks?.[i]));

    return { hpChanges, spellAttacks, numbersChanged };
}

const namesKnown =
    (participants: BattleParticipant[], viewer: Viewer) => (name: TextArg) => {
        const named = participants.filter((p) => p.basicInfo.name === name);

        return (
            named.length > 0 && named.every((p) => canSeeExactStats(p, viewer))
        );
    };

const differs = <T>(a: T[], b: T[] = []) =>
    a.length !== b.length || a.some((x, i) => x !== b[i]);

export function sanitizeLogEntry(
    entry: BattleAction,
    viewer: Viewer,
    ctx: RedactionCtx
): BattleAction {
    if (viewer.isDM) return entry;

    return scrubLogEntry(
        entryForPlayer(entry, viewer, ctx),
        hiddenNamesOf(ctx.rules),
        ctx.participants
    );
}

/** Those of `ids` whose exact numbers the viewer may not see */
const inexactIds = (
    ids: string[],
    viewer: Viewer,
    participants: BattleParticipant[]
) =>
    new Set(
        ids.filter((id) => {
            const p = participants.find((x) => x.basicInfo.id === id);

            return !p || !canSeeExactStats(p, viewer);
        })
    );

function entryForPlayer(
    entry: BattleAction,
    viewer: Viewer,
    ctx: RedactionCtx
): BattleAction {
    const e = asReaderKnows(entry, viewer, ctx);

    const { participants } = ctx;

    const system = ruleSystemOf(ctx.rules);

    const conditions = system.conditions;

    const hook = system.combat.details;

    const conceal = conditions?.concealLine ?? ((l: LogLine) => l);

    const isMiscastLine = conditions?.isMiscastLine ?? (() => false);

    const hiddenIds = (ids: string[]) => inexactIds(ids, viewer, participants);

    const concealed =
        hiddenIds((e.targets ?? []).map((t) => t.participantId)).size > 0;

    const details = e.actionDetails ?? {};

    const actor = participants.find((x) => x.basicInfo.id === e.actorId);

    const sys = details.system;

    const casterConditions =
        ((!!sys && !!hook?.actorSecret(sys)) || !!e.log?.some(isMiscastLine)) &&
        (!actor || !canSeeExactStats(actor, viewer));

    const {
        targetAC: _ac,
        damageBreakdown: _b,
        damageRows: _r,
        system: _s,
        ...rest
    } = details;

    const hideNumbers = concealed || !e.targets?.length;

    const stripsNumbers =
        hideNumbers &&
        ('targetAC' in details ||
            'damageBreakdown' in details ||
            'damageRows' in details);

    const redacted =
        sys && hook && sys.key === systemKeyOf(ctx.rules)
            ? hook.redact(sys, { hideNumbers, hideActor: casterConditions })
            : undefined;

    const visible = casterConditions
        ? e.log?.filter((l) => !isMiscastLine(l))
        : e.log;

    const redactLine = (l: LogLine) =>
        hook?.redactLine(l, namesKnown(participants, viewer)) ?? l;

    const open = withoutSecretNumbers(
        e,
        participants,
        (p) => canSeeExactStats(p, viewer),
        viewer.canSeeEnemyHp
    );

    const lines = visible?.map((l) =>
        open.line(
            concealed || casterConditions
                ? conceal(redactLine(l))
                : redactLine(l)
        )
    );

    const linesChanged = !!lines && differs(lines, e.log);

    const { hpChanges, spellAttacks, numbersChanged } = bucketedHits(
        e,
        hiddenIds([
            ...(e.hpChanges ?? []).map((h) => h.participantId),
            ...(details.spellAttacks ?? []).map((a) => a.participantId),
        ]),
        participants
    );

    if (
        !stripsNumbers &&
        !numbersChanged &&
        redacted === sys &&
        !linesChanged &&
        !casterConditions &&
        open.text === e.resultText
    )
        return e;

    const { system: _drop, ...full } = details;

    const base = {
        ...(hideNumbers ? rest : full),
        ...(spellAttacks && { spellAttacks }),
    };

    const actionDetails = redacted ? { ...base, system: redacted } : base;

    return {
        ...e,
        actionDetails,
        hpChanges,
        resultText: open.text,
        ...(lines && { log: lines }),
    };
}

export function redactLogForPlayers(
    entries: BattleAction[],
    ctx: RedactionCtx
): { entries: BattleAction[]; changed: boolean } {
    const visible = entries.filter((e) => !e.dmOnly);

    const redacted = visible.map((e) =>
        sanitizeLogEntry(e, PLAYER_VIEWER, ctx)
    );

    return {
        entries: redacted,
        changed:
            visible.length !== entries.length ||
            redacted.some((e, i) => e !== visible[i]),
    };
}

export function hiddenTargetSteps(
    steps: DamageStep[],
    targetId: string,
    log: BattleAction[],
    exact: boolean,
    knowledge?: BattleKnowledge
): DamageStep[] {
    if (exact) return steps;

    const known = new Set(
        resolveObservedTraits(log, targetId, knowledge).map((t) =>
            lineKey(t.label)
        )
    );

    const allKnown = steps.every(
        (s) => s.side === 'attacker' || known.has(lineKey(s.label))
    );

    return allKnown ? steps : steps.filter((s) => s.side === 'attacker');
}

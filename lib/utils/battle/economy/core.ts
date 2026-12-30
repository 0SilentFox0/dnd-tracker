import { EffectMarker } from '@/lib/constants/battle';
import { turnUntouched } from '@/lib/utils/battle/economy/flags';
import type {
    ActionCost,
    ActionsLeft,
    BudgetLeft,
    EconomyBlock,
    EconomyLose,
    EconomyReset,
    RuleSystemEconomy,
    SpendKind,
} from '@/lib/utils/battle/economy/types';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import type {
    BattleParticipant,
    BattleParticipantActionFlags,
} from '@/types/battle';

const FLAG_OF = {
    main: 'hasUsedAction',
    minor: 'hasUsedBonusAction',
    reaction: 'hasUsedReaction',
} as const satisfies Record<SpendKind, keyof BattleParticipantActionFlags>;

const withFlags = (
    p: BattleParticipant,
    kinds: readonly SpendKind[],
    used: boolean
): BattleParticipant => ({
    ...p,
    actionFlags: {
        ...p.actionFlags,
        ...Object.fromEntries(kinds.map((k) => [FLAG_OF[k], used])),
    },
});

const writePool = (p: BattleParticipant, n: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, pendingExtraActions: n },
});

const withActionPool = (
    p: BattleParticipant,
    n: number
): BattleParticipant =>
    (p.battleData.pendingExtraActions ?? 0) === n ? p : writePool(p, n);

const mainLeft = (p: BattleParticipant): number =>
    (p.actionFlags.hasUsedAction ? 0 : 1) +
    (p.battleData.pendingExtraActions ?? 0);

function withRestrictedLeft(p: BattleParticipant): BattleParticipant {
    const r = p.battleData.restrictedActions;

    if (!r) return p;

    const available = mainLeft(p);

    return r.left <= available
        ? p
        : {
              ...p,
              battleData: {
                  ...p.battleData,
                  restrictedActions: { ...r, left: available },
              },
          };
}

function spendMain(p: BattleParticipant): BattleParticipant {
    const pending = p.battleData.pendingExtraActions ?? 0;

    return pending > 0
        ? withFlags(writePool(p, pending - 1), ['main'], false)
        : withFlags(p, ['main'], true);
}

/** "An action or a bonus action": spending one takes the other and the pool */
const slowed = (p: BattleParticipant, other: SpendKind): BattleParticipant =>
    hasEffectMarker(p, EffectMarker.ACTION_OR_BONUS)
        ? withFlags(writePool(p, 0), [other], true)
        : p;

export const coreEconomy = {
    blocker(p: BattleParticipant, { kind }: ActionCost): EconomyBlock | null {
        return p.actionFlags[FLAG_OF[kind]] ? { code: 'spent' } : null;
    },

    canBegin(p: BattleParticipant, { kind }: ActionCost): boolean {
        return kind === 'main' ? mainLeft(p) > 0 : !p.actionFlags[FLAG_OF[kind]];
    },

    spend(p: BattleParticipant, { kind }: ActionCost): BattleParticipant {
        if (kind === 'main')
            return slowed(withRestrictedLeft(spendMain(p)), 'minor');

        const spent = withFlags(p, [kind], true);

        return kind === 'minor' ? slowed(spent, 'main') : spent;
    },

    lose(
        p: BattleParticipant,
        kinds: readonly SpendKind[],
        opts?: EconomyLose
    ): BattleParticipant {
        const lost = withFlags(p, kinds, true);

        return opts?.all ? writePool(lost, 0) : lost;
    },

    expire(p: BattleParticipant): BattleParticipant {
        return withActionPool(p, 0);
    },

    restore(
        p: BattleParticipant,
        kinds: readonly SpendKind[]
    ): BattleParticipant {
        return withFlags(p, kinds, false);
    },

    grant(p: BattleParticipant, n: number): BattleParticipant {
        if (n <= 0) return p;

        const toPool = p.actionFlags.hasUsedAction ? n - 1 : n;

        const freed = withFlags(p, ['main'], false);

        return toPool > 0
            ? writePool(
                  freed,
                  (p.battleData.pendingExtraActions ?? 0) + toPool
              )
            : freed;
    },

    reset(
        p: BattleParticipant,
        { lost, extra, writePool: always, take = 0 }: EconomyReset
    ): BattleParticipant {
        const flagged = {
            ...p,
            actionFlags: {
                ...p.actionFlags,
                hasUsedAction: lost.includes('main'),
                hasUsedBonusAction: lost.includes('minor'),
                hasUsedReaction: lost.includes('reaction'),
            },
        };

        let next = always
            ? writePool(flagged, extra)
            : withActionPool(flagged, extra);

        for (let n = Math.min(take, mainLeft(next)); n > 0; n--) {
            const spent = spendMain(next);

            // an extra action taken from the pool does not give back a lost one
            next = next.actionFlags.hasUsedAction
                ? withFlags(spent, ['main'], true)
                : spent;
        }

        return next;
    },

    left(p: BattleParticipant): ActionsLeft[] {
        const main = mainLeft(p);

        const single = (kind: 'minor' | 'reaction'): ActionsLeft => ({
            kind,
            left: p.actionFlags[FLAG_OF[kind]] ? 0 : 1,
            max: 1,
        });

        return [
            { kind: 'main', left: main, max: Math.max(1, main) },
            single('minor'),
            single('reaction'),
        ];
    },

    budgets(p: BattleParticipant): BudgetLeft[] {
        return coreEconomy
            .left(p)
            .filter((l) => l.kind !== 'reaction')
            .map(({ kind, left, max }) => ({ id: kind, left, max }));
    },

    untouched: turnUntouched,

    acted(p: BattleParticipant): boolean {
        return p.actionFlags.hasUsedAction;
    },

    mainPrice: (): number => 1,

    extraStrikes: (_p: BattleParticipant, n: number): number => n,
} satisfies RuleSystemEconomy;

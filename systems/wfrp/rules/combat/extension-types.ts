import type { Ruleset } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type {
    ActionAssertCtx,
    MitigateCtx,
    MoveEndCtx,
    ResolveAttackCtx,
    SystemConditionResult,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export interface WfrpCombatExtensions {
    /** Runs before the checks of the base; a throw rejects the action, `waivesAction` lets it through without one */
    assertAction?: readonly ((
        ctx: ActionAssertCtx
    ) => { waivesAction: true } | void)[];
    /** Runs before the checks of the base; a throw rejects the move */
    assertMoveEnd?: readonly ((ctx: MoveEndCtx) => void)[];
    /** The fighter cannot gain Momentum now */
    momentumBlocked?: readonly ((p: BattleParticipant) => boolean)[];
    /** SL the attacker gets against this target */
    attackSl?: readonly ((ctx: ResolveAttackCtx) => number)[];
    /** Advantages of the attacker in an opposed melee test */
    meleeAdvantage?: readonly ((ctx: ResolveAttackCtx) => number)[];
    /** Extra damage before the soak; a zero adds no line */
    damageBonus?: readonly ((
        ctx: MitigateCtx
    ) => { key: string; value: number })[];
    /** Leadership has just lifted this ally */
    leadershipGained?: readonly ((
        ally: BattleParticipant,
        leader: BattleParticipant
    ) => BattleParticipant)[];
    /** A cleanse of psychology removes more than Broken; null when there is nothing to remove */
    psychologyCleansed?: readonly ((
        p: BattleParticipant
    ) => { participant: BattleParticipant; messages: LogLine[] } | null)[];
    /** Log keys whose `target` number players must not see; the text has a twin `<key>Hidden` */
    concealedLines?: readonly string[];
    /** A Condition has just been gained or has grown */
    conditionGained?: readonly ((
        participants: BattleParticipant[],
        id: string,
        ctx: { rules: Ruleset; rng: Rng; round: number }
    ) => SystemConditionResult)[];
}

export const sumOf = <C>(
    parts: readonly ((ctx: C) => number)[] | undefined,
    ctx: C
): number => (parts ?? []).reduce((sum, part) => sum + part(ctx), 0);

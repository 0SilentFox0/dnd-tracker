import { CombatStatus } from '@/lib/constants/battle';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { partySightOf } from '@/lib/utils/battle/fog/party-sight';
import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import {
    canInteract,
    isOffMap,
} from '@/lib/utils/battle/participant/presence/off-map';
import { fogContextOf } from '@/lib/utils/battle/pipeline/fog-filter';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleRuleError } from '@/lib/utils/battle/store/errors';
import { isBlindTarget } from '@/lib/utils/battle/vision/invisible';
import type { BattleParticipant } from '@/types/battle';

type TargetContext = Pick<BattleMutationContext, 'isDM' | 'meta'>;

export interface UnseenTargets {
    /** In the fog, the dark or behind the walls of a mode, and not invisible: looked up as if they were not in the battle */
    unseen: ReadonlySet<string>;
    /** `isBlindTarget`: a player may strike at them blindly */
    invisible: ReadonlySet<string>;
}

const NOBODY: ReadonlySet<string> = new Set();

export const ALL_SEEN: UnseenTargets = { unseen: NOBODY, invisible: NOBODY };

// the fog hides every fallen token, but a body lying in sight is still a target
const asStanding = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, status: CombatStatus.ACTIVE },
});

/** Enemies of `actor` whose place the players are not told. */
export function unseenTargetsOf(
    ctx: TargetContext,
    participants: BattleParticipant[],
    actor: BattleParticipant
): UnseenTargets {
    const { map } = ctx.meta;

    if (ctx.isDM || !map) return ALL_SEEN;

    const isEnemy = (p: BattleParticipant) => isHostile(map, actor, p);

    const { hiddenIds } = partySightOf(
        fogContextOf(ctx.meta),
        participants.map((p) => (isFallen(p) && isEnemy(p) ? asStanding(p) : p))
    );

    if (!hiddenIds.size) return ALL_SEEN;

    // off the map the rules of `canInteract` decide, not the sight
    const offMap = (p: BattleParticipant) =>
        isOffMap(p) || (isOffMap(actor) && canInteract(actor, p));

    const unseen = new Set<string>();

    const invisible = new Set<string>();

    for (const p of participants) {
        const { id } = p.basicInfo;

        if (!hiddenIds.has(id) || !isEnemy(p) || offMap(p)) continue;

        (isBlindTarget(actor, p, participants) ? invisible : unseen).add(id);
    }

    return { unseen, invisible };
}

/** A target a player picks by id is looked up without these, as if they were not in the battle. */
export const unseenTargetIds = (
    ctx: TargetContext,
    participants: BattleParticipant[],
    actor: BattleParticipant
): ReadonlySet<string> => unseenTargetsOf(ctx, participants, actor).unseen;

export interface PickedTargets {
    targetId?: string;
    targetIds?: string[];
}

/** An id nobody has, so no later check can tell the target from an unknown one */
function withoutTargets<B extends PickedTargets>(
    body: B,
    ids: ReadonlySet<string>
): B {
    const { targetId, targetIds } = body;

    if (![targetId, ...(targetIds ?? [])].some((id) => id && ids.has(id)))
        return body;

    const renamed = (id: string) => (ids.has(id) ? `unseen:${id}` : id);

    return {
        ...body,
        ...(targetId && { targetId: renamed(targetId) }),
        ...(targetIds && { targetIds: targetIds.map(renamed) }),
    };
}

/**
 * Runs an action of a player so that its answer never tells where an unseen enemy is: one hidden by fog, darkness or a mode
 * is an unknown id, an invisible one may be hit, but a refusal says what it says of an unknown id.
 */
export async function runOnUnseenTargets<B extends PickedTargets, R>(
    ctx: Pick<BattleMutationContext, 'isDM' | 'meta' | 'participants'>,
    actorId: string | undefined,
    body: B,
    run: (body: B) => R | Promise<R>
): Promise<R> {
    const actor = actorId && findParticipant(ctx.participants, actorId);

    if (!actor || (!body.targetId && !body.targetIds?.length)) return run(body);

    const { unseen, invisible } = unseenTargetsOf(ctx, ctx.participants, actor);

    return runBlind(withoutTargets(body, unseen), invisible, run);
}

/** The second half of `runOnUnseenTargets`, for an action that looks up the unseen ones itself */
export async function runBlind<B extends PickedTargets, R>(
    body: B,
    invisible: ReadonlySet<string>,
    run: (body: B) => R | Promise<R>
): Promise<R> {
    const blind = withoutTargets(body, invisible);

    if (blind === body) return run(body);

    try {
        return await run(body);
    } catch (error) {
        if (!(error instanceof BattleRuleError)) throw error;

        return run(blind);
    }
}

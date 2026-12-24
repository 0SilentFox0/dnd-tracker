import type { BattleOperationDeps } from '@/lib/server/systems/types';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { sceneStatePatch } from '@/lib/utils/battle/scene-state';
import type { SummonDeps } from '@/lib/utils/battle/summon/ability-summons';
import { rngOf } from '@/lib/utils/common/rng';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { LegendaryActionBody } from '@/systems/d20/rules/legendary/schema';
import { legendaryAttack } from '@/systems/d20/rules/legendary/strike';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export type LegendaryDeps = Pick<BattleOperationDeps, 'spell'> & SummonDeps;

export type LegendaryOptionBody = LegendaryActionBody['option'];

export type AbilityOption = Exclude<LegendaryOptionBody, { kind: 'attack' }>;

export interface AbilityRun {
    ctx: BattleMutationContext;
    actor: BattleParticipant;
    option: AbilityOption;
    ability: ResolvedAbility;
    /** The option belongs to a module's scene action (a lair), not to the legendary pool */
    scene: boolean;
    spend: (p: BattleParticipant) => BattleParticipant;
    deps: LegendaryDeps;
}

export const poolCounter = (p: BattleParticipant) =>
    `${p.battleData.legendary?.actionsLeft ?? 0}/${p.battleData.legendary?.actions ?? 0}`;

export const sceneOf = (
    ctx: BattleMutationContext,
    sceneState: SystemSlot | undefined
): Pick<MutationResult, 'scene'> => {
    const patch = sceneStatePatch(ctx.scene.sceneState, sceneState);

    return Object.keys(patch).length > 0 ? { scene: patch } : {};
};

export const strikeIn = (
    ctx: BattleMutationContext,
    actorId: string,
    attackIndex: number,
    targetId: string
) =>
    legendaryAttack({
        participants: ctx.participants,
        actorId,
        attackIndex,
        targetId,
        map: ctx.meta.map,
        rules: ctx.meta.rules,
        round: ctx.scene.round,
        rng: rngOf(ctx),
        battleId: ctx.scene.id,
        sceneState: ctx.scene.sceneState,
    });

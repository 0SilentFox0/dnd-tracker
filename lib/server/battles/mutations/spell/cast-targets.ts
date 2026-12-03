import { API_ERRORS } from '@/lib/constants/api-errors';
import type { SpellRequestData } from '@/lib/schemas/battles';
import type {
    Resolution,
    Spellcast,
    SpellSource,
} from '@/lib/server/battles/mutations/spell/cast-types';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import { adjacencyOf } from '@/lib/utils/battle/grid/adjacency';
import { cellDistance, gridOf } from '@/lib/utils/battle/grid/geometry';
import { feetToCells } from '@/lib/utils/battle/grid/template';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { inputDiceOf, teleportSelfOf } from '@/lib/utils/battle/spell/cast/state';
import { casterSpellDice } from '@/lib/utils/battle/spell/caster-dice';
import {
    pacifiedBlock,
    resolveSpellTargets,
} from '@/lib/utils/battle/spell/spell-targeting';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import { BattleRuleError, ruleErrorOf } from '@/lib/utils/battle/store';
import { objectsNear } from '@/lib/utils/battle/summon/objects-near';
import { assertSpellRolls } from '@/lib/utils/battle/validation/dice-checks';
import { rollDiceList } from '@/lib/utils/common/dice';
import { rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle-grid';

function assertTargetsNotPacified(
    ctx: BattleMutationContext,
    order: BattleParticipant[],
    caster: BattleParticipant,
    targeting: Parameters<typeof pacifiedBlock>[2],
    targetIds: Parameters<typeof pacifiedBlock>[3]
) {
    const pacified = pacifiedBlock(
        order,
        caster,
        targeting,
        targetIds,
        ctx.meta.map
    );

    if (pacified)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_CASTER_PACIFIED,
            pacified
        );
}

function assertObjectsNear(
    ctx: BattleMutationContext,
    order: BattleParticipant[],
    caster: BattleParticipant,
    spell: Spellcast,
    targetIds: string[],
    reach: number
) {
    const orphan = targetIds.some((id) => {
        const t = findParticipant(order, id);

        return (
            !t ||
            objectsNear(
                order,
                caster.basicInfo.id,
                spell.id,
                t,
                reach,
                ctx.meta.rules,
                gridOf(ctx.meta.map)
            ).length === 0
        );
    });

    if (orphan)
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.BATTLE_SPELL_NO_OBJECT_NEAR
        );
}

function assertTeleportInRange(
    ctx: BattleMutationContext,
    caster: BattleParticipant,
    effects: Parameters<typeof teleportSelfOf>[0] | undefined,
    aim: GridPoint | undefined
) {
    const feet = teleportSelfOf(effects ?? [])?.feet;

    const from = caster.battleData.position;

    if (feet === undefined || !aim || !from) return;

    if (cellDistance(from, aim, gridOf(ctx.meta.map)) > feetToCells(feet, ctx.meta.rules))
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.BATTLE_TELEPORT_OUT_OF_RANGE
        );
}

export function resolveCastTargets(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    order: BattleParticipant[],
    caster: BattleParticipant,
    spell: Spellcast,
    source: SpellSource,
    castLevel: number | undefined,
    system?: SystemSlot
): Resolution {
    const { definition } = spell;

    const { legendaryAbility } = source;

    const targeting = resolveTargeting(definition.targeting, caster);

    assertTargetsNotPacified(
        ctx,
        order,
        caster,
        targeting,
        data.targetIds
    );

    const magic = definition.casting?.magic;

    const extension =
        magic && !source.free && !legendaryAbility && !source.grant
            ? ruleSystemOf(ctx.meta.rules).magic.tested?.declaredExtension?.({
                  system,
                  magic,
                  rules: ctx.meta.rules,
              })
            : undefined;

    const resolution = resolveSpellTargets(
        order,
        caster,
        spell,
        targeting,
        data.targetIds,
        {
            map: ctx.meta.map,
            rules: ctx.meta.rules,
            targetCell: data.targetCell,
            castLevel,
            upcastTargets: definition.upcastTargets,
            extension,
        }
    );

    if (!resolution.ok) throw ruleErrorOf('invalid_target', resolution.error);

    assertTeleportInRange(ctx, caster, definition.effects, resolution.centre);

    if (definition.perObjectFeet && !data.preview)
        assertObjectsNear(
            ctx,
            order,
            caster,
            spell,
            resolution.targetIds,
            definition.perObjectFeet
        );

    assertTargetsNotPacified(
        ctx,
        order,
        caster,
        { kind: 'self' },
        resolution.targetIds
    );

    if (
        legendaryAbility?.condition &&
        !evaluateCondition(legendaryAbility.condition, {
            owner: caster,
            event: {
                type: 'action',
                actorId: caster.basicInfo.id,
                abilityKey: legendaryAbility.key,
                targetIds: resolution.targetIds,
            },
            participants: order,
            sourceId: legendaryAbility.source.id,
            adjacent: adjacencyOf(ctx.meta.map),
        })
    )
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_ABILITY_CONDITION_UNMET
        );

    return resolution;
}

export function prepareCastDice(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    caster: BattleParticipant,
    spell: Spellcast,
    castLevel: number | undefined,
    serverRolls: boolean,
    shots = 1
) {
    const { definition } = spell;

    const inputDice = inputDiceOf(definition.effects);

    if (inputDice && data.inputCount === undefined && !data.preview)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_SPELL_INPUT_REQUIRED
        );

    const sized = casterSpellDice(
        caster,
        {
            dice: definition.dice,
            groupId: spell.groupId,
            level: spell.level,
            dieSides: definition.dieSides,
            upcastDice: definition.upcastDice,
            fixedDice: definition.fixedDice,
        },
        ctx.meta.rules,
        castLevel
    );

    const expected = inputDice
        ? { ...sized, count: Math.min(data.inputCount ?? 1, inputDice.max) }
        : sized.count > 0 &&
            'projectiles' in definition.targeting &&
            definition.targeting.projectiles
          ? { ...sized, count: sized.count * shots }
          : sized;

    // preview without rolls: the server rolls itself to show an estimate
    const diceRolls =
        (data.preview || serverRolls) && data.diceRolls.length === 0
            ? rollDiceList(`${expected.count}d${expected.sides}`, rngOf(ctx))
            : data.diceRolls;

    assertSpellRolls(expected, diceRolls);

    return { expected, diceRolls };
}

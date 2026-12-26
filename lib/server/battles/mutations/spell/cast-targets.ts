import { API_ERRORS } from '@/lib/constants/api-errors';
import type { SpellRequestData } from '@/lib/schemas/battle/battles';
import type {
    Resolution,
    Spellcast,
    SpellSource,
} from '@/lib/server/battles/mutations/spell/cast-types';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import { feetToCells } from '@/lib/utils/battle/grid/areas/template';
import {
    cellDistance,
    gridOf,
    inBounds,
} from '@/lib/utils/battle/grid/geometry';
import { adjacencyOf } from '@/lib/utils/battle/grid/reach/adjacency';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { canInteract } from '@/lib/utils/battle/participant/presence/off-map';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    cellPushOf,
    fixedTeleportFeet,
    inputDiceOf,
    teleportSelfOf,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import { passengerAdjacent } from '@/lib/utils/battle/spell/cast/movement/move-self';
import { casterSpellDice } from '@/lib/utils/battle/spell/numbers/caster-dice';
import {
    pacifiedBlock,
    resolveSpellTargets,
} from '@/lib/utils/battle/spell/spell-targeting';
import { spellHeals } from '@/lib/utils/battle/spell/targeting/healing';
import { TARGET_MISSING } from '@/lib/utils/battle/spell/targeting/types';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import { BattleRuleError, ruleErrorOf } from '@/lib/utils/battle/store';
import { objectsNear } from '@/lib/utils/battle/summon/objects-near';
import { assertSpellRolls } from '@/lib/utils/battle/validation/dice-checks';
import { rollDiceList } from '@/lib/utils/common/dice';
import { rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

const refOf = (spell: Spellcast) => ({
    ...spell,
    heals: spellHeals(spell.definition.effects),
});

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
    const feet = fixedTeleportFeet(teleportSelfOf(effects ?? []));

    const from = caster.battleData.position;

    if (feet === undefined || !aim || !from) return;

    if (cellDistance(from, aim, gridOf(ctx.meta.map)) > feetToCells(feet, ctx.meta.rules))
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.BATTLE_TELEPORT_OUT_OF_RANGE
        );
}

function resolveDestination(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    order: BattleParticipant[],
    effects: Parameters<typeof cellPushOf>[0] | undefined,
    targetIds: string[]
): GridPoint | undefined {
    const push = cellPushOf(effects ?? []);

    const cell = data.targetCell;

    if (!push || !cell) return undefined;

    const grid = gridOf(ctx.meta.map);

    const { map } = ctx.meta;

    const target = targetIds[0] ? findParticipant(order, targetIds[0]) : undefined;

    const from = target?.battleData.position;

    if (
        !map ||
        !from ||
        !inBounds(map, cell) ||
        cellDistance(from, cell, grid) > feetToCells(push.feet, ctx.meta.rules)
    )
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.BATTLE_TELEPORT_OUT_OF_RANGE
        );

    return cell;
}

function resolvePassenger(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    order: BattleParticipant[],
    caster: BattleParticipant,
    effects: Parameters<typeof teleportSelfOf>[0] | undefined
): string | undefined {
    if (!data.passengerId) return undefined;

    const passenger = findParticipant(order, data.passengerId);

    const valid =
        !!teleportSelfOf(effects ?? [])?.passenger &&
        !!passenger &&
        passenger.basicInfo.id !== caster.basicInfo.id &&
        canInteract(caster, passenger) &&
        !isHostile(ctx.meta.map, caster, passenger) &&
        !!ctx.meta.map &&
        passengerAdjacent(ctx.meta.map, caster, passenger, gridOf(ctx.meta.map));

    if (!valid)
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.BATTLE_PASSENGER_INVALID
        );

    return data.passengerId;
}

/** A round that only prepares a long cast: the last one would not find such a target, everything else about it may still change */
export function assertTargetsFound(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    order: BattleParticipant[],
    caster: BattleParticipant,
    spell: Spellcast,
    unseen: ReadonlySet<string>
): void {
    const found = resolveSpellTargets(
        order,
        caster,
        refOf(spell),
        resolveTargeting(spell.definition.targeting, caster),
        data.targetIds,
        {
            map: ctx.meta.map,
            rules: ctx.meta.rules,
            targetCell: data.targetCell,
            unseen,
        }
    );

    if (!found.ok && found.error === TARGET_MISSING)
        throw ruleErrorOf('invalid_target', found.error);
}

interface CastActors {
    data: SpellRequestData;
    order: BattleParticipant[];
    caster: BattleParticipant;
}

interface CastChoice {
    spell: Spellcast;
    source: SpellSource;
    castLevel: number | undefined;
    system?: SystemSlot;
    unseen: ReadonlySet<string>;
}

export function resolveCastTargets(
    ctx: BattleMutationContext,
    { data, order, caster }: CastActors,
    { spell, source, castLevel, system, unseen }: CastChoice
): Resolution {
    const { definition } = spell;

    const { legendaryAbility } = source;

    const targeting = resolveTargeting(definition.targeting, caster);

    assertTargetsNotPacified(
        ctx,
        order,
        caster,
        targeting,
        data.targetIds.filter((id) => !unseen.has(id))
    );

    const magic = definition.casting?.magic;

    const extension =
        magic && !source.free && !legendaryAbility && !source.grant
            ? ruleSystemOf(ctx.meta.rules).magic.tested?.declaredExtension?.({
                  system,
                  magic,
                  rules: ctx.meta.rules,
                  targeting,
              })
            : undefined;

    const resolution = resolveSpellTargets(
        order,
        caster,
        refOf(spell),
        targeting,
        data.targetIds,
        {
            map: ctx.meta.map,
            rules: ctx.meta.rules,
            targetCell: data.targetCell,
            castLevel,
            upcastTargets: definition.upcastTargets,
            extension,
            unseen,
        }
    );

    if (!resolution.ok) throw ruleErrorOf('invalid_target', resolution.error);

    assertTeleportInRange(ctx, caster, definition.effects, resolution.centre);

    const destination = resolution.centre
        ? undefined
        : resolveDestination(
              ctx,
              data,
              order,
              definition.effects,
              resolution.targetIds
          );

    const passengerId = resolvePassenger(
        ctx,
        data,
        order,
        caster,
        definition.effects
    );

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

    return {
        ...resolution,
        ...(destination && { destination }),
        ...(passengerId && { passengerId }),
    };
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

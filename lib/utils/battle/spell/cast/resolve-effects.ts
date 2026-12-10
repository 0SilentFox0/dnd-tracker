import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { resolveTargetIds } from '@/lib/utils/abilities/engine/core/targets';
import { feetToCells } from '@/lib/utils/battle/grid/template';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { runAutoReactions } from '@/lib/utils/battle/spell/auto-reaction';
import { applyAnchoredZones } from '@/lib/utils/battle/spell/cast/anchored-zone';
import type { SustainTag } from '@/lib/utils/battle/spell/cast/begin-sustain';
import { applyBursts } from '@/lib/utils/battle/spell/cast/burst';
import { applyDepartCondition } from '@/lib/utils/battle/spell/cast/depart-condition';
import {
    applyPoolHeal,
    applyTo,
    fireSpellHit,
} from '@/lib/utils/battle/spell/cast/effects';
import { applyGrantAbilities } from '@/lib/utils/battle/spell/cast/grant-ability';
import { applyGrantCasts } from '@/lib/utils/battle/spell/cast/grant-cast';
import { applyGrantLinkedDots, isGrantLinkedDot } from '@/lib/utils/battle/spell/cast/grant-linked-dot';
import { applyGrantSpells } from '@/lib/utils/battle/spell/cast/grant-spell';
import { applyHitRiders } from '@/lib/utils/battle/spell/cast/hit-rider';
import {
    moveAdjacent,
    moveToAimEnd,
    teleportTo,
} from '@/lib/utils/battle/spell/cast/move-self';
import { moveSummon } from '@/lib/utils/battle/spell/cast/move-summon';
import { applyNaturalWeapons } from '@/lib/utils/battle/spell/cast/natural-weapon';
import { applyOnSuccessEffects } from '@/lib/utils/battle/spell/cast/on-success';
import { resolveOutcome } from '@/lib/utils/battle/spell/cast/outcome';
import { phantomRequests } from '@/lib/utils/battle/spell/cast/phantom';
import {
    projectileShots,
    runProjectiles,
} from '@/lib/utils/battle/spell/cast/projectiles';
import {
    chosenSpellOnly,
    isPerTarget,
    isPoolHeal,
    moveSelfOf,
    moveSummonOf,
    readsEventDamage,
    type SpellCastState,
    spellDiceOf,
    targetOf,
    teleportSelfOf,
} from '@/lib/utils/battle/spell/cast/state';
import { inlineSummonRequests } from '@/lib/utils/battle/spell/cast/summon-inline';
import { applySuppressConditions } from '@/lib/utils/battle/spell/cast/suppress-conditions';
import { castTeleportFeet } from '@/lib/utils/battle/spell/cast/teleport-feet';
import { transformRequests } from '@/lib/utils/battle/spell/cast/transform';
import {
    applyWeaponOverrides,
    isWeaponOverride,
} from '@/lib/utils/battle/spell/cast/weapon-override';
import type {
    CastSpellParams,
    CastSpellResult,
} from '@/lib/utils/battle/types/spell-process';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export interface ResolveEffectsInput {
    state: SpellCastState;
    params: CastSpellParams;
    source: CastSpellParams['spell'];
    before: BattleParticipant[];
    readyCaster: BattleParticipant;
    castId: string;
    tag?: SustainTag;
    cast: (params: CastSpellParams) => CastSpellResult;
}

function applyMainEffects({ state, params, source }: ResolveEffectsInput): void {
    const { flow, targetIds, spell } = state;

    const def = spell.definition;

    const casterId = state.caster.basicInfo.id;

    const shots = projectileShots(
        def.targeting,
        params.targetIds,
        state.diceRolls
    );

    const shotOutcomes = shots ? runProjectiles(state, shots) : undefined;

    if (!shots) {
        for (const id of targetIds)
            state.outcomes.set(id, resolveOutcome(state, id, true));

        for (const [index, id] of targetIds.entries()) {
            def.effects.forEach((effect, effectIndex) => {
                if (
                    isPerTarget(effect) &&
                    !readsEventDamage(effect) &&
                    !isPoolHeal(effect) &&
                    !isGrantLinkedDot(effect, source.definition.effects)
                )
                    applyTo(state, effect, effectIndex, id, index);
            });
        }

        def.effects.forEach((effect, effectIndex) => {
            if (isPoolHeal(effect) && isPerTarget(effect))
                applyPoolHeal(state, effect, effectIndex, targetIds);
        });

        applyOnSuccessEffects(state, targetIds);
    }

    def.effects.forEach((effect, effectIndex) => {
        if (isPerTarget(effect) || isGrantLinkedDot(effect, def.effects)) return;

        if (
            'onlyIfAffected' in effect &&
            effect.onlyIfAffected &&
            (
                shotOutcomes ?? targetIds.map((id) => state.outcomes.get(id))
            ).every((o) => o?.skip !== false)
        )
            return;

        const event: AbilityEvent = {
            type: 'spellCast',
            phase: 'after',
            actorId: casterId,
            targetIds,
            ...state.info,
        };

        resolveTargetIds(
            targetOf(effect) as Parameters<typeof resolveTargetIds>[0],
            casterId,
            event,
            flow.ps,
            flow.ctx
        ).forEach((id, index) =>
            applyTo(state, effect, effectIndex, id, index)
        );
    });

    for (const [index, id] of targetIds.entries()) {
        def.effects.forEach((effect, effectIndex) => {
            if (isPerTarget(effect) && readsEventDamage(effect))
                applyTo(state, effect, effectIndex, id, index);
        });
    }

    if (!shots)
        for (const id of targetIds)
            fireSpellHit(state, id, state.dealtTo?.[id] ?? 0);
}

function applyAreaAndMovement(input: ResolveEffectsInput): void {
    const { state, params, source, before, cast, castId } = input;

    const { flow, targetIds, spell, castLevel } = state;

    const casterId = state.caster.basicInfo.id;

    const effects = source.definition.effects;

    const upcastSteps = ruleSystemOf(params.rules).magic.upcast.steps(
        spell.level,
        castLevel
    );

    applyHitRiders({
        flow,
        effects,
        casterId,
        targetIds,
        ability: state.ability,
        saveDc: state.saveDc,
        round: params.currentRound,
        upcastSteps,
    });

    applyGrantAbilities({
        flow,
        effects,
        casterId,
        targetIds,
        outcomes: state.outcomes,
        ability: state.ability,
        saveDc: state.saveDc,
        round: params.currentRound,
        optionIndex: params.optionIndex,
        castSl: state.castMargin,
        spellDice: spellDiceOf(state),
    });

    applyGrantLinkedDots(state, effects);

    applyNaturalWeapons({
        flow,
        effects,
        casterId,
        targetIds,
        outcomes: state.outcomes,
        ability: state.ability,
        castId,
        round: params.currentRound,
        optionIndex: params.optionIndex,
    });

    const overrides = chosenSpellOnly(effects, params.optionIndex).filter(
        isWeaponOverride
    );

    if (overrides.length > 0) {
        const applied = applyWeaponOverrides({
            participants: flow.ps,
            caster: state.caster,
            targetIds: targetIds.filter((id) => {
                const o = state.outcomes?.get(id);

                return !o || (!o.skip && !o.negateEffects);
            }),
            effects: overrides,
            spell,
            ability: state.ability,
            castLevel,
            round: params.currentRound,
            rules: params.rules,
            rng: flow.ctx.rng,
        });

        flow.ps = applied.participants;
        flow.messages.push(...applied.messages);
    }

    applySuppressConditions({
        flow,
        effects: chosenSpellOnly(effects, params.optionIndex),
        targetIds: targetIds.filter((id) => {
            const o = state.outcomes?.get(id);

            return !o || (!o.skip && !o.negateEffects);
        }),
        round: params.currentRound,
        spellId: spell.id,
    });

    applyAnchoredZones({
        flow,
        effects,
        casterId,
        targetIds,
        ability: state.ability,
        spellId: spell.id,
        saveDc: state.saveDc,
        dice: spellDiceOf(state),
        round: params.currentRound,
        castSl: state.castMargin,
    });

    applyBursts({
        flow,
        effects,
        casterId,
        centreId: targetIds[0],
        targetIds,
        spell,
        saveDc: state.saveDc,
        upcastSteps,
    });

    const lateBursts = () =>
        applyBursts({
            flow,
            effects,
            casterId,
            centreId: targetIds[0],
            targetIds,
            aim: params.aim,
            phase: 'late',
            spell,
            saveDc: state.saveDc,
            upcastSteps,
        });

    const summonMove = moveSummonOf(effects);

    if (summonMove?.kind === 'moveSummon' && !params.dryRun)
        moveSummon({
            flow,
            casterId,
            spell,
            feet: summonMove.feet,
            aim: params.aim,
        });

    const moveSelf = moveSelfOf(effects);

    if (moveSelf && (moveSelf.to === 'aimEnd' || targetIds[0])) {
        const moved =
            moveSelf.to === 'aimEnd'
                ? moveToAimEnd(
                      flow.ctx.map,
                      flow.ps,
                      casterId,
                      params.aim,
                      spell.definition.targeting,
                      flow.ctx.rules
                  )
                : moveAdjacent(
                      flow.ctx.map,
                      flow.ps,
                      casterId,
                      targetIds[0]
                  );

        flow.ps = moved.participants;

        if (moved.message) flow.messages.push(moved.message);
    }

    const teleport = teleportSelfOf(effects);

    if (teleport && !params.dryRun) {
        const caster = findParticipant(flow.ps, casterId);

        const candidate = params.passengerId
            ? findParticipant(flow.ps, params.passengerId)
            : undefined;

        const passengerId =
            teleport.passenger &&
            candidate &&
            caster &&
            candidate.basicInfo.id !== casterId &&
            !isHostile(flow.ctx.map, caster, candidate)
                ? candidate.basicInfo.id
                : undefined;

        if (teleport.departCondition)
            applyDepartCondition(state, teleport.departCondition);

        const feet = castTeleportFeet(teleport, caster, state.castMargin ?? 0);

        const teleported = teleportTo(
            flow.ctx.map,
            flow.ps,
            casterId,
            params.aim,
            {
                ...(feet !== undefined && {
                    maxCells: feetToCells(feet, flow.ctx.rules),
                }),
                ...(passengerId && { passengerId }),
                gate: {
                    rules: flow.ctx.rules,
                    rng: flow.ctx.rng,
                    round: flow.ctx.round,
                },
            }
        );

        flow.ps = teleported.participants;

        if (teleported.message) flow.messages.push(teleported.message);
    }

    // a preview cannot place the burst around the post-teleport spot
    if (!(teleport && params.dryRun)) lateBursts();

    if (
        spell.definition.resolution.kind === 'attack' &&
        !params.grant?.inline?.auto
    ) {
        for (const id of targetIds)
            runAutoReactions(
                flow,
                {
                    attackerId: casterId,
                    targetId: id,
                    targetHpBefore:
                        findParticipant(before, id)?.combatStats.currentHp ?? 0,
                },
                cast
            );
    }
}

function registerFollowUps(input: ResolveEffectsInput): void {
    const { state, params, source, readyCaster, castId, tag } = input;

    const { flow, targetIds, spell, castLevel } = state;

    const casterId = state.caster.basicInfo.id;

    const effects = source.definition.effects;

    const round = params.currentRound;

    if (tag)
        state.summons = state.summons.map((s) =>
            s.spellId === spell.id && !s.concentrationOf
                ? { ...s, concentrationOf: tag }
                : s
        );

    applyGrantCasts({
        flow,
        effects,
        casterId,
        targetIds,
        spell,
        castId,
        round,
        concentrationOf: tag,
        optionIndex: params.optionIndex,
        upcastSteps: ruleSystemOf(params.rules).magic.upcast.steps(
            spell.level,
            castLevel
        ),
        casterLevel: state.caster.abilities.level,
    });

    applyGrantSpells({
        flow,
        effects,
        casterId,
        spell,
        picked: params.pickedSpell,
        optionIndex: params.optionIndex,
        castId,
        round,
    });

    state.summons.push(
        ...inlineSummonRequests({
            effects: chosenSpellOnly(effects, params.optionIndex),
            caster: readyCaster,
            rules: flow.ctx.rules,
            spell,
            castLevel,
            saveDc: state.saveDc,
            dice: spellDiceOf(state),
            round,
            castId,
            concentrationOf: tag,
            rng: flow.ctx.rng,
        })
    );

    state.summons.push(...phantomRequests(state, effects, castId));

    state.transforms.push(
        ...transformRequests(
            state,
            chosenSpellOnly(effects, params.optionIndex),
            round,
            castId,
            tag,
            { pickedId: params.pickedId, pickedIds: params.pickedIds }
        )
    );
}

export function resolveEffects(input: ResolveEffectsInput): void {
    const { state, tag } = input;

    const psBeforeEffects = state.flow.ps;

    applyMainEffects(input);
    applyAreaAndMovement(input);

    if (tag)
        state.flow.ps = ruleSystemOf(input.params.rules).magic.sustain.tag(
            psBeforeEffects,
            state.flow.ps,
            tag,
            state.ability.key
        );

    registerFollowUps(input);
}

import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { resolveTargetIds } from '@/lib/utils/abilities/engine/core/run/targets';
import type { CastTag } from '@/lib/utils/battle/cast-tags';
import { runAutoReactions } from '@/lib/utils/battle/spell/auto-reaction';
import { applyAnchoredZones } from '@/lib/utils/battle/spell/cast/anchored-zone';
import { applyBursts } from '@/lib/utils/battle/spell/cast/burst';
import {
    chosenSpellOnly,
    isPerTarget,
    isPoolHeal,
    readsEventDamage,
    targetOf,
    teleportSelfOf,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import { applyGrantCasts } from '@/lib/utils/battle/spell/cast/grants/cast';
import { isGrantLinkedDot } from '@/lib/utils/battle/spell/cast/grants/linked-dot';
import { applyGrantSpells } from '@/lib/utils/battle/spell/cast/grants/spell';
import { applyTargetGrants } from '@/lib/utils/battle/spell/cast/grants/target-grants';
import {
    applyHit,
    applyPoolHeal,
    applyTo,
    fireSpellHit,
} from '@/lib/utils/battle/spell/cast/hit/effects';
import { applyCastMovement } from '@/lib/utils/battle/spell/cast/movement/cast-movement';
import { applyOnSuccessEffects } from '@/lib/utils/battle/spell/cast/on-success';
import { resolveOutcome } from '@/lib/utils/battle/spell/cast/outcome/outcome';
import { phantomRequests } from '@/lib/utils/battle/spell/cast/phantom';
import {
    projectileShots,
    runProjectiles,
} from '@/lib/utils/battle/spell/cast/projectiles';
import {
    type SpellCastState,
    spellDiceOf,
} from '@/lib/utils/battle/spell/cast/state';
import { inlineSummonRequests } from '@/lib/utils/battle/spell/cast/summon-inline';
import { transformRequests } from '@/lib/utils/battle/spell/cast/transform';
import { clockByCaster } from '@/lib/utils/battle/turn/caster-clock';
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
    tag?: CastTag;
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

        for (const [index, id] of targetIds.entries())
            applyHit(
                state,
                id,
                index,
                (effect) =>
                    isPerTarget(effect) &&
                    !readsEventDamage(effect) &&
                    !isPoolHeal(effect) &&
                    !isGrantLinkedDot(effect, source.definition.effects)
            );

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
    const { state, params, source, castId } = input;

    const { flow, targetIds, spell } = state;

    const { effects } = source.definition;

    const casterId = state.caster.basicInfo.id;

    const upcastSteps = ruleSystemOf(params.rules).magic.upcast.steps(
        spell.level,
        state.castLevel
    );

    applyTargetGrants(state, params, { effects, castId, upcastSteps });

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

    const burst = {
        flow,
        effects,
        casterId,
        centreId: targetIds[0],
        targetIds,
        spell,
        saveDc: state.saveDc,
        upcastSteps,
    };

    applyBursts(burst);
    applyCastMovement(state, params, effects);

    // a preview cannot place the burst around the post-teleport spot
    if (!(params.dryRun && teleportSelfOf(effects)))
        applyBursts({ ...burst, aim: params.aim, phase: 'late' });

    reactToAttack(input);
}

function reactToAttack({
    state,
    params,
    before,
    cast,
}: ResolveEffectsInput): void {
    if (
        state.spell.definition.resolution.kind !== 'attack' ||
        params.grant?.inline?.auto
    )
        return;

    for (const id of state.targetIds)
        runAutoReactions(
            state.flow,
            {
                attackerId: state.caster.basicInfo.id,
                targetId: id,
                targetHpBefore:
                    findParticipant(before, id)?.combatStats.currentHp ?? 0,
            },
            cast
        );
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

    state.flow.ps = clockByCaster(psBeforeEffects, state.flow.ps, {
        effects: input.source.definition.effects,
        abilityKey: state.ability.key,
        casterId: state.caster.basicInfo.id,
        optionIndex: input.params.optionIndex,
    });

    registerFollowUps(input);
}

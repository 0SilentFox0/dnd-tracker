import type {
    CriticalEffect,
    CriticalEffectType,
} from '@/lib/constants/critical-effects';
import { dynamicTextRef, textRef } from '@/lib/i18n/text-ref';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { rollDiceBonuses } from '@/lib/utils/abilities/engine/core/dice-bonus';
import {
    findParticipant,
    replaceParticipant,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/usage';
import { narrowEventTarget } from '@/lib/utils/abilities/engine/core/when';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import { autoCritsAdjacent } from '@/lib/utils/battle/attack/adjacent-crit';
import {
    forcedRollMode,
    rollModeReasons,
} from '@/lib/utils/battle/attack/bonus';
import { critDoublesDice } from '@/lib/utils/battle/attack/crit-dice';
import { cancelCritIfImmune } from '@/lib/utils/battle/attack/crit-immunity';
import { critRulesOf } from '@/lib/utils/battle/attack/crit-rules';
import { critThresholdOf } from '@/lib/utils/battle/attack/crit-threshold';
import {
    applyAttackCritToFlow,
    applyCriticalEffect,
    critFlavorIndex,
    critNameRef,
} from '@/lib/utils/battle/attack/critical';
import {
    fire,
    fireNested,
    getP,
    put,
} from '@/lib/utils/battle/common/action-flow';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { diceBonusLine } from '@/lib/utils/battle/common/dice-bonus-line';
import { saveResolvedEvent } from '@/lib/utils/battle/common/emit-events';
import {
    type CritKind,
    randomCritEffect,
} from '@/lib/utils/battle/crit-choice/catalog';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { getEffectiveArmorClass } from '@/lib/utils/battle/participant/helpers';
import { reactToHit } from '@/lib/utils/battle/reaction/hit-against';
import { savesOf } from '@/lib/utils/battle/saves/access';
import { spellAttackType } from '@/lib/utils/battle/spell/attack-type';
import type {
    Outcome,
    SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import { spellAttackBonus } from '@/lib/utils/battle/spell/power';
import { withSaveImmunity } from '@/lib/utils/battle/spell/save-immunity';
import { participantImmuneToSpell } from '@/lib/utils/battle/spell/spell-immunity';
import { rollGroups } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { RaceModifier } from '@/lib/utils/spells/model/schema';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const NON_PARTICIPANT_EFFECTS = new Set<CriticalEffectType>([
    'negate_damage',
    'negate_effects',
    'double_damage',
]);

const SKIPPED: Outcome = { skip: true, factor: 0, raceMultiplier: 0 };

const UNAFFECTED: Outcome = { skip: false, factor: 1, raceMultiplier: 1 };

function raceEffect(
    mods: RaceModifier[],
    target: BattleParticipant
): { immune: boolean; multiplier: number } {
    const raceId = target.abilities.raceId;

    const percent = raceId
        ? mods
              .filter((m) => m.raceId === raceId)
              .reduce((sum, m) => sum + m.percent, 0)
        : 0;

    return {
        immune: percent <= -100,
        multiplier: Math.max(0, (100 + percent) / 100),
    };
}

function resolveSpellAttack(
    state: SpellCastState,
    target: BattleParticipant,
    raceMultiplier: number
): Outcome {
    const { flow, caster, spell } = state;

    const id = target.basicInfo.id;

    const attackRoll = ruleSystemOf(flow.ctx.rules).magic.attackRoll;

    // system rule: a base without magic.attackRoll auto-hits, and the log says so
    if (!attackRoll) {
        flow.messages.push(
            textRef('battleActions.spell.attackAuto', {
                name: target.basicInfo.name,
            })
        );

        return { skip: false, factor: 1, raceMultiplier };
    }

    const targeting = spell.definition.targeting;

    const range = 'range' in targeting ? targeting.range : undefined;

    const pseudoAttack: BattleAttack = {
        name: spell.name,
        type: spellAttackType(targeting),
        attackBonus: 0,
        damageDice: '',
        damageType: 'magic',
        ...(range !== undefined && { range: String(range) }),
    };

    const { mode } = forcedRollMode(
        rollModeReasons(caster, pseudoAttack, flow.ps, {
            targetId: id,
            map: flow.ctx.map,
            rules: flow.ctx.rules,
        })
    );

    const mods = withSelf(flow.ps, caster);

    const modifiers = collectModifiers(mods, caster.basicInfo.id, {
        stat: 'attackBonus',
        attackKind: attackKindOf(pseudoAttack.type),
    });

    const dice = rollDiceBonuses(modifiers.rolls, state.rng);

    const bonus =
        (state.attackBonus ??
            spellAttackBonus(
                caster,
                flow.ctx.rules,
                spell.definition.addAbilityMod === true
            )) +
        modifiers.flat +
        dice.total;

    if (dice.rolls.length > 0)
        flow.messages.push(diceBonusLine(caster.basicInfo.name, dice.rolls));

    const ac = getEffectiveArmorClass(
        target,
        flow.ps,
        state.actionModifiers[id]
    );

    const {
        roll,
        rolls,
        crit: natural,
        fumble,
        hit: rolledHitBase,
    } = attackRoll({
        mode,
        rng: state.rng,
        presetRoll: state.attackRolls.find((a) => a.participantId === id)?.roll,
        bonus,
        ac,
        critOn: critThresholdOf(flow.ctx.rules, mods, caster.basicInfo.id),
        fumbleOn: critRulesOf(flow.ctx.rules).fumbleOn,
    });

    const adjustedAttack = ruleSystemOf(
        flow.ctx.rules
    ).combat.attack?.adjustSpellAttack?.({
        participants: flow.ps,
        casterId: caster.basicInfo.id,
        targetId: id,
        natural: roll,
        total: roll + bonus,
        ac,
        attackKind: attackKindOf(pseudoAttack.type),
        hit: rolledHitBase,
        locked: natural || fumble,
        rng: state.rng,
        round: flow.ctx.round,
        map: flow.ctx.map,
        rules: flow.ctx.rules,
    });

    if (adjustedAttack) {
        flow.ps = applyRollUses(flow.ps, adjustedAttack.uses, flow.ctx.round);
        flow.messages.push(...adjustedAttack.lines);
    }

    const rolledHit = adjustedAttack?.hit ?? rolledHitBase;

    const total = adjustedAttack?.total ?? roll + bonus;

    const adjacentCrit =
        rolledHit &&
        !natural &&
        autoCritsAdjacent({
            participants: flow.ps,
            attacker: caster,
            target,
            attack: pseudoAttack,
            map: flow.ctx.map,
            targetExtra: state.actionModifiers[id],
        });

    const immune =
        rolledHit &&
        (natural || adjacentCrit) &&
        cancelCritIfImmune(
            { isCritical: true },
            flow.ps,
            id,
            state.actionModifiers[id]
        ).cancelled;

    const crit = !immune && (natural || adjacentCrit);

    const reacted =
        rolledHit && !crit
            ? reactToHit(flow, {
                  attackerId: caster.basicInfo.id,
                  targetId: id,
                  attackKind: attackKindOf(pseudoAttack.type),
                  spellAttack: true,
                  total,
                  defense: ac,
                  fumble,
                  targetExtra: state.actionModifiers[id],
              })
            : null;

    const hit = reacted ? reacted.isHit : rolledHit;

    const finalAc = reacted ? reacted.defense : ac;

    state.attacks.push({
        participantId: id,
        roll,
        total,
        ac: finalAc,
        hit,
        crit: hit && crit,
    });

    const note =
        mode !== 'normal'
            ? textRef('battleActions.spell.rollNote', {
                  mode,
                  rolls: rolls.join('/'),
              })
            : '';

    const name = target.basicInfo.name;

    const line = textRef('battleActions.spell.attack', {
        name,
        roll,
        bonus,
        total,
        ac: finalAc,
        note,
    });

    const kind: CritKind | null =
        crit && hit ? 'success' : fumble ? 'fail' : null;

    const rules = flow.ctx.rules;

    const effect =
        kind && critRulesOf(rules).effects
            ? pickAttackCrit(state, id, kind)
            : undefined;

    const type = effect?.effect.type;

    let critExtra = 0;

    const maxed = type === 'max_damage' && state.diceCount > 0;

    if (maxed)
        critExtra = Math.max(
            0,
            state.diceCount * state.diceSides -
                state.diceRolls.reduce((a, b) => a + b, 0)
        );
    else if (
        hit &&
        critDoublesDice(flow.ctx.rules, crit) &&
        state.diceCount > 0
    )
        critExtra = rollGroups(
            [{ count: state.diceCount, size: state.diceSides }],
            state.rng
        ).reduce((a, b) => a + b, 0);

    if (type === 'additional_damage')
        critExtra += rollGroups([{ count: 1, size: 6 }], state.rng)[0];

    const doubled =
        hit &&
        !maxed &&
        critDoublesDice(flow.ctx.rules, crit) &&
        state.diceCount > 0;

    if (adjacentCrit && !immune)
        flow.messages.push(textRef('battleLog.crit.adjacent'));

    if (immune) flow.messages.push(textRef('battleLog.crit.cancelled'));

    flow.messages.push(
        textRef(
            !hit
                ? 'battleActions.spell.attackMiss'
                : crit
                  ? doubled
                      ? 'battleActions.spell.attackCritDouble'
                      : 'battleActions.spell.attackCrit'
                  : 'battleActions.spell.attackHit',
            { line }
        )
    );

    if (effect) {
        const flavorIndex = critFlavorIndex(effect, {
            battleId: state.battleId,
            round: flow.ctx.round,
            attackerId: caster.basicInfo.id,
            targetId: id,
            suffix: 's',
        });

        const flavor = dynamicTextRef(
            `battleTerms.crits.attack.${effect.type}.${effect.id}.flavor.${flavorIndex}`,
            { attacker: caster.basicInfo.name, target: name }
        );

        flow.messages.push(
            textRef('battleLog.spell.saveCrit', {
                target: name,
                effect: critNameRef(effect),
                flavor,
            })
        );

        applyAttackCritToFlow(
            flow,
            effect,
            { attackerId: caster.basicInfo.id, targetId: id },
            { offTurn: spell.definition.cost === 'reaction' }
        );
    }

    if (!hit) {
        fire(flow, {
            type: 'miss',
            actorId: caster.basicInfo.id,
            targetId: id,
            attackKind: attackKindOf(pseudoAttack.type),
            spellId: spell.id,
        });

        return spell.definition.resolution.kind === 'attack' &&
            spell.definition.resolution.halfOnMiss
            ? { ...UNAFFECTED, raceMultiplier, halfMiss: true }
            : SKIPPED;
    }

    return {
        skip: false,
        factor: 1,
        raceMultiplier: raceMultiplier * (type === 'double_damage' ? 2 : 1),
        ...(critExtra > 0 && { critExtra }),
        attack: { kind: attackKindOf(pseudoAttack.type), crit },
    };
}

function pickAttackCrit(
    state: SpellCastState,
    id: string,
    kind: CritKind
): CriticalEffect | undefined {
    const { flow, caster } = state;

    const info = {
        source: 'attack',
        kind,
        actorId: caster.basicInfo.id,
        targetId: id,
    } as const;

    if (flow.ctx.crit) return flow.ctx.crit(info);

    const c = critRulesOf(flow.ctx.rules);

    return randomCritEffect('attack', kind, state.rng, {
        success: c.disabledSuccess,
        fail: c.disabledFail,
    });
}

function applySaveCrit(
    state: SpellCastState,
    id: string,
    kind: CritKind
): CriticalEffect['effect'] | undefined {
    const { flow, caster } = state;

    if (!flow.ctx.crit) return undefined;

    const effect = flow.ctx.crit({
        source: 'save',
        kind,
        actorId: caster.basicInfo.id,
        targetId: id,
    });

    if (!effect) return undefined;

    const target = getP(flow, id);

    const flavor = dynamicTextRef(
        `battleTerms.crits.save.${effect.type}.${effect.id}.flavor.${critFlavorIndex(effect, { battleId: state.battleId, round: flow.ctx.round, attackerId: caster.basicInfo.id, targetId: id })}`,
        { attacker: caster.basicInfo.name, target: target.basicInfo.name }
    );

    flow.messages.push(
        textRef('battleLog.spell.saveCrit', {
            target: target.basicInfo.name,
            effect: critNameRef(effect, 'save'),
            flavor,
        })
    );

    if (!NON_PARTICIPANT_EFFECTS.has(effect.effect.type))
        put(
            flow,
            applyCriticalEffect(target, effect, flow.ctx.round, {
                table: 'save',
            })
        );

    return effect.effect;
}

export function resolveOutcome(
    state: SpellCastState,
    id: string,
    withSave: boolean
): Outcome {
    const { flow, spell } = state;

    const def = spell.definition;

    const target = findParticipant(flow.ps, id);

    if (!target) return SKIPPED;

    if (
        participantImmuneToSpell(
            target,
            spell.id,
            flow.ps,
            state.actionModifiers[id],
            state.caster.basicInfo.id
        )
    ) {
        flow.messages.push(
            textRef('battleActions.spell.immune', {
                target: target.basicInfo.name,
            })
        );

        return SKIPPED;
    }

    const race = raceEffect(def.raceModifiers, target);

    if (race.immune) {
        flow.messages.push(
            textRef('battleActions.spell.raceImmune', {
                target: target.basicInfo.name,
                spell: spell.name,
            })
        );

        return SKIPPED;
    }

    let factor = 1;

    if (withSave && def.resolution.kind === 'save') {
        const { ability: baseAbility, orAbility, onSuccess } = def.resolution;

        const saves = savesOf(flow.ctx.rules);

        const saveAbility = orAbility
            ? saves.bestAbility(
                  target,
                  [baseAbility, orAbility],
                  flow.ps,
                  flow.ctx.rules
              )
            : baseAbility;

        const dc = state.saveDc;

        const modeIf = (def.resolution.saveModeIf ?? []).filter((e) =>
            evaluateCondition(e.if, {
                owner: state.caster,
                participants: flow.ps,
                event: narrowEventTarget(null, state.caster.basicInfo.id, id),
                rules: flow.ctx.rules,
                map: flow.ctx.map,
            })
        );

        const r = saves.roll({
            target,
            ability: saveAbility,
            dc,
            ...(modeIf.some((e) => e.mode === 'advantage') && {
                advantage: true,
            }),
            ...(modeIf.some((e) => e.mode === 'disadvantage') && {
                disadvantage: true,
            }),
            participants: flow.ps,
            rules: flow.ctx.rules,
            rng: state.rng,
            presetRoll: state.saveRolls.find((s) => s.participantId === id)
                ?.roll,
            vsSpell: true,
            source: {
                tags: def.resolution.tags,
                creatureType: state.caster.abilities.creatureType,
            },
            rider: flow.ctx.crit?.rider,
            round: flow.ctx.round,
            map: flow.ctx.map,
        });

        const { roll, mod, bonus, total } = r;

        const natural =
            !!flow.ctx.crit &&
            critRulesOf(flow.ctx.rules).effects &&
            !r.autoFail
                ? (ruleSystemOf(flow.ctx.rules).magic.saveCrit?.(roll) ?? null)
                : null;

        const saveCrit = natural !== null;

        const base = saveCrit ? { ...r, success: natural === 'success' } : r;

        const resisted = isHostile(flow.ctx.map, state.caster, target)
            ? saves.resolve(target, base)
            : { result: base, participant: target, message: null };

        if (resisted.message)
            flow.ps = replaceParticipant(flow.ps, resisted.participant);

        flow.ps = applyRollUses(flow.ps, r.uses, flow.ctx.round);

        if (r.rollModLines) flow.messages.push(...r.rollModLines);

        const success = resisted.result.success;

        const margin = r.autoFail ? -99 : dc === undefined ? 0 : total - dc;

        const saveInfo = {
            success,
            margin: success ? Math.max(0, margin) : Math.min(-1, margin),
        };

        state.saves.push({
            participantId: id,
            ability: saveAbility,
            roll,
            result: success ? 'success' : 'fail',
            ...(r.mode !== 'normal' && { mode: r.mode, rolls: r.rolls }),
            ...(r.autoFail && { autoFail: true }),
        });

        const evasive =
            saveAbility === 'dexterity' &&
            onSuccess === 'half' &&
            saves.evasion.has(flow.ps, target);

        if (evasive) factor = saves.evasion.factor(success, true);
        else if (success) factor = onSuccess === 'half' ? 0.5 : 0;

        const extra = bonus ? `${bonus < 0 ? '-' : '+'}${Math.abs(bonus)}` : '';

        const note =
            r.mode !== 'normal'
                ? textRef('battleActions.spell.rollNote', {
                      mode: r.mode,
                      rolls: r.rolls.join('/'),
                  })
                : '';

        const outcome = success ? (factor > 0 ? 'half' : 'success') : 'fail';

        if (r.bonusDice?.length)
            flow.messages.push(
                diceBonusLine(target.basicInfo.name, r.bonusDice)
            );

        flow.messages.push(
            r.autoFail
                ? textRef('battleActions.spell.saveAutoFail', {
                      target: target.basicInfo.name,
                      dc: dc ?? '—',
                  })
                : textRef('battleActions.spell.save', {
                      target: target.basicInfo.name,
                      roll,
                      mod: `${mod < 0 ? '-' : '+'}${Math.abs(mod)}`,
                      extra,
                      total,
                      dc: dc ?? '—',
                      note,
                      outcome,
                      evasive: evasive ? 'yes' : 'no',
                  })
        );

        if (resisted.message) flow.messages.push(resisted.message);

        fireNested(
            flow,
            saveResolvedEvent({
                actorId: state.caster.basicInfo.id,
                targetId: id,
                ability: saveAbility,
                success,
            })
        );

        const crit =
            natural && (natural === 'success' || !success)
                ? applySaveCrit(state, id, natural)
                : undefined;

        if (crit?.type === 'negate_damage') factor = 0;

        if (success && def.resolution.immunityAfterSave) {
            const immunity = def.resolution.immunityAfterSave;

            const current = getP(flow, id);

            const marked = withSaveImmunity(current, {
                spellId: spell.id,
                spellName: spell.name,
                caster: state.caster,
                rounds: immunity.rounds,
                hours: immunity.hours,
                round: flow.ctx.round,
            });

            if (marked !== current) {
                put(flow, marked);

                flow.messages.push(
                    textRef('battleLog.spell.saveImmunity', {
                        target: current.basicInfo.name,
                        spell: spell.name,
                    })
                );
            }
        }

        if (factor === 0) return { ...SKIPPED, save: saveInfo };

        return {
            save: saveInfo,
            skip: false,
            factor,
            raceMultiplier:
                race.multiplier * (crit?.type === 'double_damage' ? 2 : 1),
            ...(crit?.type === 'negate_effects' && { negateEffects: true }),
        };
    }

    if (withSave && def.resolution.kind === 'systemTest') {
        const { test, difficulty, opposed, onPass } = def.resolution;

        const resist = ruleSystemOf(flow.ctx.rules).magic.tested?.resistTest;

        if (resist) {
            const r = resist({
                target,
                caster: state.caster,
                participants: flow.ps,
                test,
                difficulty,
                opposed,
                castSl: state.castMargin ?? 0,
                rules: flow.ctx.rules,
                rng: state.rng,
                presetRoll: state.saveRolls.find((s) => s.participantId === id)
                    ?.roll,
            });

            flow.messages.push(...r.lines);

            if (r.passed && onPass === 'none') return SKIPPED;

            return {
                skip: false,
                factor: r.passed ? 0.5 : 1,
                raceMultiplier: race.multiplier,
                ...(r.passed && { resisted: true as const }),
            };
        }
    }

    if (
        withSave &&
        def.resolution.kind === 'attack' &&
        isHostile(flow.ctx.map, state.caster, target)
    )
        return resolveSpellAttack(state, target, race.multiplier);

    return { skip: false, factor, raceMultiplier: race.multiplier };
}

export function outcomeFor(state: SpellCastState, id: string): Outcome {
    const known = state.outcomes.get(id);

    if (known) return known;

    const target = findParticipant(state.flow.ps, id);

    const outcome =
        target && isHostile(state.flow.ctx.map, state.caster, target)
            ? resolveOutcome(state, id, false)
            : UNAFFECTED;

    state.outcomes.set(id, outcome);

    return outcome;
}

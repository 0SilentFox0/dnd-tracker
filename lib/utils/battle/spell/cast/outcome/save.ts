import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import { replaceParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { conditionKeysOf } from '@/lib/utils/abilities/engine/core/run/condition-keys';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import { narrowEventTarget } from '@/lib/utils/abilities/engine/core/when';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import {
    applyCriticalEffect,
    critFlavorIndex,
    critNameRef,
} from '@/lib/utils/battle/attack/crit/critical';
import { critRulesOf } from '@/lib/utils/battle/attack/crit/rules';
import {
    fireNested,
    getP,
    put,
} from '@/lib/utils/battle/common/action-flow';
import { diceBonusLine } from '@/lib/utils/battle/common/dice-bonus-line';
import { saveResolvedEvent } from '@/lib/utils/battle/common/emit-events';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { savesOf } from '@/lib/utils/battle/saves/access';
import { absentSaveLine } from '@/lib/utils/battle/saves/none';
import { saveVerdict } from '@/lib/utils/battle/saves/verdict';
import { castCover } from '@/lib/utils/battle/spell/cast/outcome/cover';
import { SKIPPED } from '@/lib/utils/battle/spell/cast/outcome/shared';
import type {
    Outcome,
    SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import { withSaveImmunity } from '@/lib/utils/battle/spell/save-immunity';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type {
    CriticalEffect,
    CriticalEffectType,
    CritKind,
} from '@/types/battle/crits';

const NON_PARTICIPANT_EFFECTS = new Set<CriticalEffectType>([
    'negate_damage',
    'negate_effects',
    'double_damage',
]);

type SaveResolution = Extract<
    SpellCastState['spell']['definition']['resolution'],
    { kind: 'save' }
>;

interface SaveCtx {
    state: SpellCastState;
    target: BattleParticipant;
    resolution: SaveResolution;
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
            applyCriticalEffect(target, effect, flow.ctx.round, flow.ctx.rules, {
                table: 'save',
            })
        );

    return effect.effect;
}

/** Advantage, disadvantage and auto-fail the spell itself imposes on this target */
function forcedModes({ state, target, resolution }: SaveCtx) {
    const { flow } = state;

    const modeIf = (resolution.saveModeIf ?? []).filter((e) =>
        evaluateCondition(e.if, {
            owner: state.caster,
            participants: flow.ps,
            event: narrowEventTarget(null, target.basicInfo.id),
            rules: flow.ctx.rules,
            map: flow.ctx.map,
        })
    );

    return {
        ...(modeIf.some((e) => e.mode === 'advantage') && {
            advantage: true,
        }),
        ...(modeIf.some((e) => e.mode === 'disadvantage') && {
            disadvantage: true,
        }),
        ...(modeIf.some((e) => e.mode === 'autoFail') && { autoFail: true }),
    };
}

function rollTargetSave({ state, target, resolution }: SaveCtx) {
    const { flow } = state;

    const id = target.basicInfo.id;

    const saves = savesOf(flow.ctx.rules);

    const cover = castCover(state, target);

    const saveAbility = resolution.orAbility
        ? saves.bestAbility(
              target,
              [resolution.ability, resolution.orAbility],
              flow.ps,
              flow.ctx.rules,
              cover
          )
        : resolution.ability;

    const dc = state.saveDc;

    const r = saves.roll({
        target,
        ability: saveAbility,
        dc,
        ...forcedModes({ state, target, resolution }),
        cover,
        participants: flow.ps,
        rules: flow.ctx.rules,
        rng: state.rng,
        presetRoll: state.saveRolls.find((s) => s.participantId === id)?.roll,
        vsSpell: true,
        source: {
            tags: resolution.tags,
            creatureType: state.caster.abilities.creatureType,
            conditions: conditionKeysOf(state.spell.definition.effects),
        },
        rider: flow.ctx.crit?.rider,
        round: flow.ctx.round,
        map: flow.ctx.map,
    });

    const natural =
        !!flow.ctx.crit && critRulesOf(flow.ctx.rules).effects && !r.autoFail
            ? (ruleSystemOf(flow.ctx.rules).magic.saveCrit?.(r.roll) ?? null)
            : null;

    const base =
        natural !== null ? { ...r, success: natural === 'success' } : r;

    const resisted = isHostile(flow.ctx.map, state.caster, target)
        ? saves.resolve(target, base)
        : { result: base, participant: target, message: null };

    if (resisted.message)
        flow.ps = replaceParticipant(flow.ps, resisted.participant);

    flow.ps = applyRollUses(flow.ps, r.uses, flow.ctx.round);

    if (r.rollModLines) flow.messages.push(...r.rollModLines);

    const evasive =
        saveAbility === 'dexterity' &&
        resolution.onSuccess === 'half' &&
        saves.evasion.has(flow.ps, target);

    const verdict = saveVerdict(
        {
            result: resisted.result,
            dc,
            onSuccess: resolution.onSuccess,
            evasive,
            turned: !base.success && resisted.result.success,
            target,
            rules: flow.ctx.rules,
        },
        evasive
            ? saves.evasion.factor(resisted.result.success, true)
            : undefined
    );

    const { success, degree, damageFactor: factor } = verdict;

    const margin = r.autoFail ? -99 : dc === undefined ? 0 : r.total - dc;

    const saveInfo = {
        success,
        margin: success ? Math.max(0, margin) : Math.min(-1, margin),
        ...(degree !== undefined && { degree }),
    };

    state.saves.push({
        participantId: id,
        ability: saveAbility,
        roll: r.roll,
        result: success ? 'success' : 'fail',
        ...(degree !== undefined && { degree }),
        ...(r.mode !== 'normal' && { mode: r.mode, rolls: r.rolls }),
        ...(r.autoFail && { autoFail: true }),
    });

    return {
        r,
        natural,
        resisted,
        success,
        saveInfo,
        saveAbility,
        evasive,
        factor,
        dc,
        line: verdict.line,
    };
}

function logSaveResult(
    { state, target }: SaveCtx,
    rolled: ReturnType<typeof rollTargetSave>
) {
    const { flow } = state;

    const { r, resisted, success, evasive, factor, dc, line } = rolled;

    const { roll, mod, bonus, total } = r;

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
        flow.messages.push(diceBonusLine(target.basicInfo.name, r.bonusDice));

    flow.messages.push(
        line ??
            (r.autoFail
            ? textRef('battleActions.spell.saveAutoFail', {
                  target: target.basicInfo.name,
                  dc: dc ?? '—',
                  dcOf: state.caster.basicInfo.id,
              })
            : textRef('battleActions.spell.save', {
                  target: target.basicInfo.name,
                  roll,
                  mod: `${mod < 0 ? '-' : '+'}${Math.abs(mod)}`,
                  extra,
                  total,
                  dc: dc ?? '—',
                  dcOf: state.caster.basicInfo.id,
                  note,
                  outcome,
                  evasive: evasive ? 'yes' : 'no',
              }))
    );

    if (resisted.message) flow.messages.push(resisted.message);
}

function markSaveImmunity({ state, target, resolution }: SaveCtx) {
    const { flow, spell } = state;

    const immunity = resolution.immunityAfterSave;

    if (!immunity) return;

    const current = getP(flow, target.basicInfo.id);

    const marked = withSaveImmunity(current, {
        spellId: spell.id,
        spellName: spell.name,
        caster: state.caster,
        rounds: immunity.rounds,
        hours: immunity.hours,
        round: flow.ctx.round,
    });

    if (marked === current) return;

    put(flow, marked);

    flow.messages.push(
        textRef('battleLog.spell.saveImmunity', {
            target: current.basicInfo.name,
            spell: spell.name,
        })
    );
}

export function resolveSaveOutcome(
    ctx: SaveCtx,
    raceMultiplier: number
): Outcome {
    const { state, target } = ctx;

    const { flow } = state;

    const id = target.basicInfo.id;

    if (savesOf(flow.ctx.rules).absent) {
        flow.messages.push(absentSaveLine(target, state.spell.name));

        const save = { success: true, margin: 0 };

        return ctx.resolution.onSuccess === 'half'
            ? { save, skip: false, factor: 0.5, raceMultiplier }
            : { ...SKIPPED, save };
    }

    const rolled = rollTargetSave(ctx);

    const { natural, success, saveInfo, saveAbility } = rolled;

    let { factor } = rolled;

    logSaveResult(ctx, rolled);

    fireNested(
        flow,
        saveResolvedEvent({
            actorId: state.caster.basicInfo.id,
            targetId: id,
            ability: saveAbility,
            success,
            degree: saveInfo.degree,
        })
    );

    const crit =
        natural && (natural === 'success' || !success)
            ? applySaveCrit(state, id, natural)
            : undefined;

    if (crit?.type === 'negate_damage') factor = 0;

    if (success) markSaveImmunity(ctx);

    if (factor === 0) return { ...SKIPPED, save: saveInfo };

    return {
        save: saveInfo,
        skip: false,
        factor,
        raceMultiplier:
            raceMultiplier * (crit?.type === 'double_damage' ? 2 : 1),
        ...(crit?.type === 'negate_effects' && { negateEffects: true }),
    };
}

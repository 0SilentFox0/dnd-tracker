import type { AbilityKey } from '@/lib/constants/abilities';
import {
    collectModifiers,
    exhaustionLevel,
    type ModifierResult,
    rollDiceBonuses,
    type Ruleset,
    withSelf,
} from '@/lib/utils/battle/kit';
import type {
    CheckRollInput,
    CheckRollResult,
    CheckSubject,
    D20Mode,
} from '@/lib/utils/battle/saves/types';
import { skillAbility, type SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { rollD20WithMode } from '@/systems/d20/rules/dice/roll-d20';
import {
    applyD20RollMods,
    rollModsFor,
} from '@/systems/d20/rules/dice/roll-mods';
import {
    armorPenalty,
    armorPenaltyAffects,
} from '@/systems/d20/rules/proficiency/trained';
import type { BattleParticipant } from '@/types/battle';

const covers = (
    skills: readonly SkillKey[] | 'all',
    skill: SkillKey | undefined
) => skills === 'all' || (!!skill && skills.includes(skill));

const abilityOf = (subject: CheckSubject): AbilityKey =>
    'skill' in subject
        ? skillAbility(subject.skill)
        : subject.ability;

const skillOf = (subject: CheckSubject): SkillKey | undefined =>
    'skill' in subject ? subject.skill : undefined;

function exhaustionVariant(p: BattleParticipant, rules: Ruleset) {
    return (
        p.battleData.activeEffects.find((e) => e.exhaustionVariant)
            ?.exhaustionVariant ?? rules.conditions.exhaustion
    );
}

const CHECK_FLAGS = [
    'checkAdvantage',
    'checkDisadvantage',
    'skillProficiency',
    'skillExpertise',
] as const;

type CheckFlags = ModifierResult['flags'];

const checkFlags = (
    actor: BattleParticipant,
    participants: BattleParticipant[]
): CheckFlags =>
    collectModifiers(withSelf(participants, actor), actor.basicInfo.id, {
        flags: CHECK_FLAGS,
    }).flags;

function modeFrom(
    actor: BattleParticipant,
    subject: CheckSubject,
    flags: CheckFlags,
    rules: Ruleset,
    extraAdvantage = false
): D20Mode {
    const skill = skillOf(subject);

    const has = (flag: 'checkAdvantage' | 'checkDisadvantage') =>
        flags.some((f) => f.flag === flag && covers(f.skills, skill));

    const adv = has('checkAdvantage') || extraAdvantage;

    const dis =
        has('checkDisadvantage') ||
        (exhaustionLevel(actor) >= 1 &&
            exhaustionVariant(actor, rules) === '2014') ||
        (armorPenalty(actor) && armorPenaltyAffects(abilityOf(subject)));

    return adv && !dis ? 'advantage' : dis && !adv ? 'disadvantage' : 'normal';
}

const checkModifiers = (
    actor: BattleParticipant,
    subject: CheckSubject,
    participants: BattleParticipant[]
): ModifierResult =>
    collectModifiers(withSelf(participants, actor), actor.basicInfo.id, {
        stat: 'checkBonus',
        skill: skillOf(subject),
        checkAbility: abilityOf(subject),
    });

function bonusFrom(
    actor: BattleParticipant,
    subject: CheckSubject,
    flags: CheckFlags,
    rules: Ruleset,
    extra = 0
): { mod: number; bonus: number } {
    const skill = skillOf(subject);

    const listed = (flag: 'skillProficiency' | 'skillExpertise', s: SkillKey) =>
        flags.some((f) => f.flag === flag && f.skills.includes(s));

    const proficient =
        !!skill &&
        (!!actor.abilities.skillProficiencies?.includes(skill) ||
            listed('skillProficiency', skill));

    const manual = skill ? actor.abilities.skillLevels?.[skill] : undefined;

    const half =
        !proficient &&
        (manual === 0.5 || (!!skill && !!actor.abilities.halfProficiency));

    const expert = manual === 2 || (!!skill && listed('skillExpertise', skill));

    const proficiency = proficient
        ? actor.abilities.proficiencyBonus * (expert ? 2 : 1)
        : half
          ? Math.floor(actor.abilities.proficiencyBonus / 2)
          : 0;

    const exhaustion =
        exhaustionVariant(actor, rules) === '2024'
            ? -2 * exhaustionLevel(actor)
            : 0;

    return {
        mod: actor.abilities.modifiers[abilityOf(subject)],
        bonus: proficiency + exhaustion + extra,
    };
}

export function checkBonus(
    actor: BattleParticipant,
    subject: CheckSubject,
    participants: BattleParticipant[],
    rules: Ruleset
): { mod: number; bonus: number } {
    const modifiers = checkModifiers(actor, subject, participants);

    return bonusFrom(
        actor,
        subject,
        checkFlags(actor, participants),
        rules,
        modifiers.flat + rollDiceBonuses(modifiers.rolls).total
    );
}

export function rollCheck(input: CheckRollInput): CheckRollResult {
    const { actor, subject, participants, rules, rng, presetRoll } = input;

    const flags = checkFlags(actor, participants);

    const mode = modeFrom(actor, subject, flags, rules, !!input.advantage);

    const { roll, rolls } = rollD20WithMode(mode, rng, presetRoll);

    const modifiers = checkModifiers(actor, subject, participants);

    const dice = rollDiceBonuses(modifiers.rolls, rng);

    const { mod, bonus } = bonusFrom(
        actor,
        subject,
        flags,
        rules,
        modifiers.flat + dice.total
    );

    const raw = roll + mod + bonus;

    const needed = input.needed;

    const mods = rollModsFor({
        participants: withSelf(participants, actor),
        holderId: actor.basicInfo.id,
        roll: 'check',
        round: input.round,
        map: input.map,
        rules,
    }).filter(
        (m) =>
            (m.effect.checkAbility === undefined ||
                m.effect.checkAbility === abilityOf(subject)) &&
            (needed !== undefined ||
                m.effect.mode === 'reroll' ||
                m.effect.mode === 'floor')
    );

    const adjusted = mods.length
        ? applyD20RollMods({
              roll: 'check',
              natural: roll,
              total: raw,
              needed: needed ?? Infinity,
              locked: false,
              holder: actor,
              mods,
              rng,
          })
        : null;

    return {
        roll: adjusted?.natural ?? roll,
        rolls,
        mod,
        bonus,
        total: adjusted?.total ?? raw,
        mode,
        ...(dice.rolls.length > 0 && { bonusDice: dice.rolls }),
        ...(adjusted?.uses.length && { uses: adjusted.uses }),
        ...(adjusted?.lines.length && { rollModLines: adjusted.lines }),
    };
}

export function passivePerception(
    p: BattleParticipant,
    participants: BattleParticipant[],
    rules: Ruleset
): number {
    const flags = checkFlags(p, participants);

    const modifiers = checkModifiers(p, { skill: 'perception' }, participants);

    const { mod, bonus } = bonusFrom(
        p,
        { skill: 'perception' },
        flags,
        rules,
        modifiers.flat + rollDiceBonuses(modifiers.rolls).total
    );

    const mode = modeFrom(p, { skill: 'perception' }, flags, rules);

    return (
        10 +
        mod +
        bonus +
        (mode === 'advantage' ? 5 : mode === 'disadvantage' ? -5 : 0)
    );
}

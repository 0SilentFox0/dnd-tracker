import type { RollInput } from './types';

import type { AbilityKey } from '@/lib/constants/abilities';
import {
    replaceParticipant,
    type Ruleset,
    textRef,
} from '@/lib/utils/battle/kit';
import { checkBonus, rollCheck } from '@/systems/d20/rules/checks/roll-check';
import { getSpellSaveDC } from '@/systems/d20/rules/magic/formulas';
import { resolveSave } from '@/systems/d20/rules/saves/legendary';
import { rollSave } from '@/systems/d20/rules/saves/roll-save';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const skillBonus = (
    p: BattleParticipant,
    skill: 'athletics' | 'acrobatics',
    ps: BattleParticipant[],
    rules: Ruleset
) => {
    const { mod, bonus } = checkBonus(p, { skill }, ps, rules);

    return mod + bonus;
};

function bestSkill(
    p: BattleParticipant,
    ps: BattleParticipant[],
    rules: Ruleset
): 'athletics' | 'acrobatics' {
    return skillBonus(p, 'acrobatics', ps, rules) >
        skillBonus(p, 'athletics', ps, rules)
        ? 'acrobatics'
        : 'athletics';
}

export const grappleDc = (grappler: BattleParticipant, rules: Ruleset) =>
    getSpellSaveDC(
        grappler.abilities.proficiencyBonus,
        grappler.abilities.modifiers.strength,
        rules.formulas.saveDcBase
    );

export function contest(
    input: {
        attacker: BattleParticipant;
        target: BattleParticipant;
    } & RollInput
): { success: boolean; message: LogLine; participants: BattleParticipant[] } {
    const { attacker, target, participants, rules, rng } = input;

    if (rules.actions.variant === '2024') {
        const ability =
            target.abilities.modifiers.dexterity >
            target.abilities.modifiers.strength
                ? 'dexterity'
                : 'strength';

        const dc = grappleDc(attacker, rules);

        const rolled = rollSave({
            target,
            ability,
            dc,
            participants,
            rules,
            rng,
            vsSpell: false,
            source: {
                creatureType: attacker.abilities.creatureType,
                conditions: [],
            },
        });

        const { result, participant, message } = resolveSave(target, rolled);

        return {
            success: !result.success,
            message: textRef(
                message
                    ? 'battleActions.grapple.contestSaveNote'
                    : 'battleActions.grapple.contestSave',
                {
                    dc,
                    dcOf: attacker.basicInfo.id,
                    target: target.basicInfo.name,
                    total: rolled.total,
                    ...(message && { note: message }),
                }
            ),
            participants: message
                ? replaceParticipant(participants, participant)
                : participants,
        };
    }

    const mine = rollCheck({
        actor: attacker,
        subject: { skill: 'athletics' },
        participants,
        rules,
        rng,
    });

    const theirs = rollCheck({
        actor: target,
        subject: { skill: bestSkill(target, participants, rules) },
        participants,
        rules,
        rng,
    });

    return {
        success: mine.total > theirs.total,
        message: textRef('battleActions.grapple.contestRoll', {
            mine: mine.total,
            theirs: theirs.total,
        }),
        participants,
    };
}

export function escapeAgainstDc(
    input: { escaper: BattleParticipant; dc: number } & RollInput
): { success: boolean; message: LogLine } {
    const { escaper, dc, participants, rules, rng } = input;

    const mine = rollCheck({
        actor: escaper,
        subject: { skill: bestSkill(escaper, participants, rules) },
        participants,
        rules,
        rng,
    });

    return {
        success: mine.total >= dc,
        message: textRef('battleActions.grapple.contestDc', {
            mine: mine.total,
            dc,
        }),
    };
}

export function escapeWithAbility(
    input: {
        escaper: BattleParticipant;
        ability: AbilityKey;
        dc: number;
    } & RollInput
): { success: boolean; message: LogLine } {
    const { escaper, ability, dc, participants, rules, rng } = input;

    const mine = rollCheck({
        actor: escaper,
        subject: { ability },
        participants,
        rules,
        rng,
    });

    return {
        success: mine.total >= dc,
        message: textRef('battleActions.grapple.contestDc', {
            mine: mine.total,
            dc,
        }),
    };
}

export function escapeContest(
    input: {
        escaper: BattleParticipant;
        grappler: BattleParticipant;
    } & RollInput
): { success: boolean; message: LogLine } {
    const { escaper, grappler, participants, rules, rng } = input;

    if (rules.actions.variant === '2024')
        return escapeAgainstDc({
            escaper,
            dc: grappleDc(grappler, rules),
            participants,
            rules,
            rng,
        });

    const mine = rollCheck({
        actor: escaper,
        subject: { skill: bestSkill(escaper, participants, rules) },
        participants,
        rules,
        rng,
    });

    const theirs = rollCheck({
        actor: grappler,
        subject: { skill: 'athletics' },
        participants,
        rules,
        rng,
    });

    return {
        success: mine.total > theirs.total,
        message: textRef('battleActions.grapple.contestRoll', {
            mine: mine.total,
            theirs: theirs.total,
        }),
    };
}

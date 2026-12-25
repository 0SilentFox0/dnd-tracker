import type { AbilityKey } from '@/lib/constants/abilities';
import {
    collectModifiers,
    type ModifierResult,
    rollDiceBonuses,
    type Ruleset,
    type SaveSourceTag,
    suppressionFilter,
    textRef,
    uniqueLines,
    withSelf,
} from '@/lib/utils/battle/kit';
import type {
    SaveRollInput,
    SaveRollMode,
    SaveRollResult,
    SaveSource,
} from '@/lib/utils/battle/saves/types';
import { rollD20WithMode } from '@/systems/d20/rules/dice/roll-d20';
import {
    applyD20RollMods,
    rollModsFor,
} from '@/systems/d20/rules/dice/roll-mods';
import {
    ARMOR_PENALTY_LABEL,
    armorPenalty,
    armorPenaltyAffects,
} from '@/systems/d20/rules/proficiency/trained';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const SPELL_MODE_LABEL: LogLine = textRef('battleLog.saves.spellMode');

const covers = (
    abilities: readonly AbilityKey[] | 'all',
    ability: AbilityKey
) => abilities === 'all' || abilities.includes(ability);

const SAVE_FLAGS = [
    'saveAdvantage',
    'saveDisadvantage',
    'autoFailSave',
    'saveProficiency',
] as const;

type SaveFlagEntries = ModifierResult['entries'];

const saveFlagEntries = (
    ps: BattleParticipant[],
    id: string
): SaveFlagEntries => collectModifiers(ps, id, { flags: SAVE_FLAGS }).entries;

function matchesSource(
    flag: {
        vsTags?: readonly SaveSourceTag[];
        vsCreatureTypes?: string[];
        vsConditions?: readonly string[];
    },
    source?: SaveSource
): boolean {
    if (
        flag.vsConditions &&
        !flag.vsConditions.some((c) => source?.conditions?.includes(c))
    )
        return false;

    if (flag.vsTags && !flag.vsTags.some((t) => source?.tags?.includes(t)))
        return false;

    if (!flag.vsCreatureTypes) return true;

    const type = source?.creatureType?.trim().toLowerCase();

    return (
        !!type &&
        flag.vsCreatureTypes.some((t) => t.trim().toLowerCase() === type)
    );
}

interface SaveModeReasons {
    advantage: LogLine[];
    disadvantage: LogLine[];
}

function modeOfReasons({
    advantage,
    disadvantage,
}: SaveModeReasons): SaveRollMode {
    const adv = advantage.length > 0;

    const dis = disadvantage.length > 0;

    if (adv === dis) return 'normal';

    return adv ? 'advantage' : 'disadvantage';
}

function modeFrom(
    entries: SaveFlagEntries,
    ability: AbilityKey,
    vsSpell?: boolean,
    armorBlocked = false,
    source?: SaveSource
): {
    mode: SaveRollMode;
    autoFail: boolean;
    reasons: SaveModeReasons;
} {
    const advantage = entries
        .filter(
            (e) =>
                e.flag?.flag === 'saveAdvantage' &&
                covers(e.flag.abilities, ability) &&
                (!e.flag.vsSpells || vsSpell) &&
                matchesSource(e.flag, source)
        )
        .map((e) => e.label);

    const disadvantage = [
        ...entries
            .filter(
                (e) =>
                    e.flag?.flag === 'saveDisadvantage' &&
                    covers(e.flag.abilities, ability) &&
                    matchesSource(e.flag, source)
            )
            .map((e) => e.label),
        ...(armorBlocked && armorPenaltyAffects(ability)
            ? [ARMOR_PENALTY_LABEL]
            : []),
    ];

    const autoFail = entries.some(
        (e) =>
            e.flag?.flag === 'autoFailSave' &&
            e.flag.abilities.includes(ability)
    );

    const reasons = {
        advantage: uniqueLines(advantage),
        disadvantage: uniqueLines(disadvantage),
    };

    return { mode: modeOfReasons(reasons), autoFail, reasons };
}

export function saveRollMode(
    target: BattleParticipant,
    ability: AbilityKey,
    participants: BattleParticipant[],
    opts: { vsSpell?: boolean; source?: SaveSource } = {}
): {
    mode: SaveRollMode;
    autoFail: boolean;
    reasons: SaveModeReasons;
} {
    return modeFrom(
        saveFlagEntries(withSelf(participants, target), target.basicInfo.id),
        ability,
        opts.vsSpell,
        armorPenalty(target),
        opts.source
    );
}

function proficiencyBonus(
    target: BattleParticipant,
    ability: AbilityKey,
    entries: SaveFlagEntries,
    rules: Ruleset
): number {
    const byRules =
        rules.saves.proficiency &&
        !!target.abilities.saveProficiencies?.includes(ability);

    const byFlag = entries.some(
        (e) =>
            e.flag?.flag === 'saveProficiency' &&
            e.flag.abilities.includes(ability)
    );

    return byRules || byFlag ? target.abilities.proficiencyBonus : 0;
}

const coverBonus = (ability: AbilityKey, cover = 0) =>
    ability === 'dexterity' ? cover : 0;

export function bestSaveAbility(
    target: BattleParticipant,
    [first, second]: [AbilityKey, AbilityKey],
    participants: BattleParticipant[],
    rules: Ruleset,
    cover?: number
): AbilityKey {
    const entries = saveFlagEntries(
        withSelf(participants, target),
        target.basicInfo.id
    );

    const bonus = (a: AbilityKey) =>
        target.abilities.modifiers[a] +
        proficiencyBonus(target, a, entries, rules) +
        coverBonus(a, cover);

    return bonus(second) > bonus(first) ? second : first;
}

/** The caller (a spell) may add advantage or disadvantage on top of the flags of the target */
function askedMode(
    { advantage, disadvantage }: SaveRollInput,
    reasons: SaveModeReasons
): SaveRollMode {
    const withAsked = (lines: LogLine[], asked: boolean | undefined) =>
        asked ? [...lines, SPELL_MODE_LABEL] : lines;

    return modeOfReasons({
        advantage: withAsked(reasons.advantage, advantage),
        disadvantage: withAsked(reasons.disadvantage, disadvantage),
    });
}

/** Rider and roll modifiers may turn a failed save; without a DC there is nothing to turn */
function adjustSave(
    { target, dc, rules, rng, round, map, rider }: SaveRollInput,
    ps: BattleParticipant[],
    { natural, base }: { natural: number; base: number }
) {
    if (dc === undefined) return { offered: undefined, adjusted: null, raw: base };

    const offered =
        natural > 1 && base < dc
            ? rider?.({ holder: target, kind: 'save', total: base, needed: dc })
            : undefined;

    const raw = base + (offered?.bonus ?? 0);

    const adjusted = applyD20RollMods({
        roll: 'save',
        natural,
        total: raw,
        needed: dc,
        locked: false,
        holder: target,
        mods: rollModsFor({
            participants: ps,
            holderId: target.basicInfo.id,
            roll: 'save',
            round,
            map,
            rules,
        }),
        rng,
    });

    return { offered, adjusted, raw };
}

export function rollSave(input: SaveRollInput): SaveRollResult {
    const { target, ability, rules, rng } = input;

    const mod = target.abilities.modifiers[ability];

    const ps = withSelf(input.participants, target);

    const entries = saveFlagEntries(ps, target.basicInfo.id);

    const flagged = modeFrom(
        entries,
        ability,
        input.vsSpell,
        armorPenalty(target),
        input.source
    );

    const mode = askedMode(input, flagged.reasons);

    if (flagged.autoFail || input.autoFail)
        return {
            roll: 0,
            rolls: [],
            mod,
            bonus: 0,
            total: 0,
            success: false,
            mode,
            autoFail: true,
        };

    const { roll, rolls } = rollD20WithMode(mode, rng, input.presetRoll);

    const modifiers = collectModifiers(
        ps,
        target.basicInfo.id,
        { stat: 'savingThrow', saveAbility: ability },
        [],
        {
            suppressed: suppressionFilter(
                { map: input.map, participants: ps, rules },
                target
            ),
        }
    );

    const dice = rollDiceBonuses(modifiers.rolls, rng);

    const bonus =
        proficiencyBonus(target, ability, entries, rules) +
        coverBonus(ability, input.cover) +
        modifiers.flat +
        dice.total;

    const { offered, adjusted, raw } = adjustSave(input, ps, {
        natural: roll,
        base: roll + mod + bonus,
    });

    return {
        roll: adjusted?.natural ?? roll,
        rolls,
        mod,
        bonus,
        total: adjusted?.total ?? raw,
        ...(adjusted?.uses.length && { uses: adjusted.uses }),
        ...(adjusted?.lines.length && { rollModLines: adjusted.lines }),
        ...(dice.rolls.length > 0 && { bonusDice: dice.rolls }),
        ...(offered && { riderBonus: offered.bonus }),
        success: adjusted ? adjusted.success : false,
        mode,
        autoFail: false,
    };
}

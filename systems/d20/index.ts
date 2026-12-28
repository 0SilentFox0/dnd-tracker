import { D20_ACTIONS } from './rules/actions';
import { D20_ACTION_USES } from './rules/actions/action-uses';
import {
    D20_ATTACK_HOOKS,
    d20AbortedRoll,
    resolveD20Attack,
} from './rules/attack';
import { D20_REACH, d20AttackAbility } from './rules/attack/ability';
import { predictD20Roll } from './rules/attack/predict';
import { d20RejudgeHit } from './rules/attack/rejudge';
import { d20EncounterBudget, d20HitModel } from './rules/balance';
import { readD20Columns, writeD20Columns } from './rules/characteristics/codec';
import { D20_CHARACTERISTICS_COLUMNS } from './rules/characteristics/columns';
import { concentrationFallout } from './rules/concentration/damaged';
import { D20_CONDITION_SET } from './rules/conditions';
import { d20CritCatalog } from './rules/crit/catalog';
import { d20Damage } from './rules/damage';
import { d20CanonDamage } from './rules/damage/canon';
import { d20CombineResistance } from './rules/damage/resistance';
import { D20_HERO_BUILD } from './rules/hero/build';
import { d20Initiative, d20TieBreak } from './rules/initiative';
import { D20_OFF_TURN_ACTIONS } from './rules/legendary';
import { D20_MAGIC } from './rules/magic';
import {
    d20PersistSettlement,
    d20RestoreExhaustion,
    d20RestoreSlots,
} from './rules/participant/settlement';
import { d20UnitCaster } from './rules/participant/unit-caster';
import { d20UnitSpellDc } from './rules/participant/unit-spell-dc';
import { d20UnitCr, isStatblockUnit } from './rules/participant/unit-statblock';
import { proficiencyForLevel } from './rules/proficiency/level';
import { d20MaxHp } from './rules/progression/max-hp';
import { d20XpFor } from './rules/progression/xp';
import { D20_REACTIONS } from './rules/reactions';
import { describeD20RestLog } from './rules/rest/log';
import { d20Rest } from './rules/rest/rules';
import { D20_PROFICIENCY, D20_SAVES } from './rules/saves';
import { d20SheetBlock } from './rules/sheet/block';
import { d20HalfProficiency } from './rules/sheet/half-proficiency';
import { d20AttackParts } from './rules/sheet/lines';
import { d20SheetRest } from './rules/sheet/rest';
import { D20_STAT_COLUMNS, d20StatProfile } from './rules/stats';
import { D20_TURN } from './rules/turn';

import { sheetScores, textRef } from '@/lib/utils/battle/kit';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import { D20_SKILLS } from '@/systems/d20/constants/skills';
import { D20_DAMAGE_MODEL } from '@/systems/d20/rules/damage/model';
import { d20OnZeroHp } from '@/systems/d20/rules/damage/zero-hp';
import { d20ZoneAttack } from '@/systems/d20/rules/magic/spell-roll';
import { D20_UNIT_RATING } from '@/systems/d20/rules/progression/unit-rating';
import { D20_HELD_DIE } from '@/systems/d20/rules/rider/held';
import { rollFromSheet } from '@/systems/d20/rules/sheet/roll';
import type { SheetRollSubject } from '@/types/characters/sheet-rolls';

export const D20_MODULE: RuleSystemDefinition = {
    key: 'd20',
    progression: {
        levels: true,
        xpFor: d20XpFor,
        hpLabel: {
            prefix: null,
            chip: 'HP',
            scale: textRef('battleDm.row.scaleHp'),
            logChange: textRef('battleLog.details.hpChange'),
            buffHint: textRef('battleDm.panel.buffHint'),
            debuffHint: textRef('battleDm.panel.debuffHint'),
            revive: textRef('battleDm.revive.message'),
            edit: {
                hint: textRef('battleDm.tools.pHp.hint'),
                less: textRef('battleDm.row.hpMinus'),
                more: textRef('battleDm.row.hpPlus'),
            },
        },
        maxHp: d20MaxHp,
        proficiency: (level, rules) =>
            proficiencyForLevel(level, rules.formulas),
        classes: (rules) => rules.classes.enabled,
        unitRating: D20_UNIT_RATING,
        encounterBudget: d20EncounterBudget,
        initiativeRange: (rules) => ({
            min: rules.initiative.heroMin,
            max: rules.initiative.heroMax,
        }),
    },
    stats: {
        columns: [{ owns: D20_STAT_COLUMNS }],
        profile: d20StatProfile,
    },
    sheet: {
        blocks: [d20SheetBlock],
        rest: d20SheetRest,
        skills: D20_SKILLS,
        halfProficiency: d20HalfProficiency,
        attackParts: d20AttackParts,
    },
    characteristics: {
        persisted: false,
        columnView: {
            columns: D20_CHARACTERISTICS_COLUMNS,
            read: readD20Columns,
            write: writeD20Columns,
        },
        defaults: () => undefined,
        isEmpty: (v) =>
            v == null || (typeof v === 'object' && Object.keys(v).length === 0),
        sheetBlock: () => undefined,
    },
    sheetTest: {
        accepts: (body) => body.kind !== 'test',
        roll: (i) =>
            rollFromSheet(i.participant, i.body as SheetRollSubject, i),
    },
    rest: d20Rest,
    characterLog: { describe: [describeD20RestLog] },
    combat: {
        judge: 'client',
        crit: (rules) => rules.criticals,
        critCatalog: d20CritCatalog,
        autoXp: (rules) => rules.encounters.autoXp,
        attackAbility: d20AttackAbility,
        reach: D20_REACH,
        heldDie: D20_HELD_DIE,
        attack: D20_ATTACK_HOOKS,
        zoneAttack: d20ZoneAttack,
        coverVsEffects: d20CanonDamage,
        resistsAbilityDamage: d20CanonDamage,
        dice: 20,
        actionEconomy: { bonusAction: true, reaction: true },
        resolveAttack: resolveD20Attack,
        predictRoll: predictD20Roll,
        secondDie: true,
        rejudgeHit: d20RejudgeHit,
        damage: d20Damage,
        combineResistance: d20CombineResistance,
        abortedRoll: d20AbortedRoll,
        onZeroHp: d20OnZeroHp,
        onDamaged: [concentrationFallout],
        turn: D20_TURN,
        actions: D20_ACTIONS,
        actionUses: D20_ACTION_USES,
        reactions: D20_REACTIONS,
        offTurnActions: D20_OFF_TURN_ACTIONS,
        saves: D20_SAVES,
        proficiency: D20_PROFICIENCY,
        initiative: d20Initiative,
        tieBreak: d20TieBreak,
        hitModel: d20HitModel,
    },
    participant: {
        damageModel: D20_DAMAGE_MODEL,
        fromCharacter: [sheetScores],
        unitStatblock: isStatblockUnit,
        fromUnit: [d20UnitCr, d20UnitCaster, d20UnitSpellDc],
        restore: [d20RestoreExhaustion, d20RestoreSlots],
        persist: [d20PersistSettlement],
    },
    conditionSet: D20_CONDITION_SET,
    magic: D20_MAGIC,
    heroBuild: D20_HERO_BUILD,
    identity: { alignments: true },
    compendium: true,
    lineage: true,
    attacks: true,
    spells: true,
    items: true,
    inventory: true,
};

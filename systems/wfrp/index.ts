import { heroWounds } from './rules/characteristics/fold';
import { keepForeign } from './rules/characteristics/foreign';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
    fortuneMax,
    readCharacteristics,
} from './rules/characteristics/keys';
import { wfrpStatProfile } from './rules/characteristics/profile';
import {
    initialCharacteristics,
    isEmptyCharacteristics,
    reconcileCharacteristics,
    redactCharacteristics,
} from './rules/characteristics/reconcile';
import { wfrpSheetBlock } from './rules/characteristics/sheet-block';
import { assertWfrpAction } from './rules/combat/assert-action';
import { wfrpCorrosiveBlood } from './rules/combat/corrosive-blood';
import { wfrpActionDetails } from './rules/combat/details';
import { WFRP_HEALTH_LINES } from './rules/combat/health-lines';
import { wfrpInitiative } from './rules/combat/initiative';
import { assertWfrpInput } from './rules/combat/input';
import { wfrpMomentumOnDamage } from './rules/combat/momentum';
import {
    participantStats,
    wfrpBaseStats,
    wfrpParticipantFields,
} from './rules/combat/participant';
import {
    resolveWfrpAttack,
    wfrpAbortedRoll,
    wfrpAttackTarget,
} from './rules/combat/resolve-attack';
import { wfrpTargetable } from './rules/combat/targetable';
import { WFRP_CONDITIONS } from './rules/conditions';
import { WFRP_CONDITION_SET } from './rules/conditions/standard-set';
import { editionOf } from './rules/edition';
import { WFRP_EQUIPMENT } from './rules/equipment';
import { describeWfrpLog } from './rules/log/describe';
import { wfrpAddPending, wfrpAddSessionUsed } from './rules/persist-added';
import { redactWfrpSlot } from './rules/redact';
import { WFRP_POOLS } from './rules/resource-pools';
import { onSession } from './rules/session';
import { acceptsWfrpSheetTest, rollWfrpSheetTest } from './rules/sheet-test';
import {
    parseWfrpSheetExtra,
    wfrpSheetSpends,
    wfrpSheetStaleError,
} from './rules/sheet-test/extra';
import { wfrpFromStored, wfrpPersist } from './rules/state-parts';
import { WFRP_ADVANCEMENT } from './rules/talents';
import { WFRP_TRAITS } from './rules/traits';
import { targetHasTag } from './rules/traits/creature';
import { sizeOn5eScale } from './rules/traits/size';
import { WFRP_TURN } from './rules/turn';

import { COINS } from '@/lib/constants/characters/inventory';
import { sheetScores, textRef } from '@/lib/utils/battle/kit';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import { noMagic } from '@/lib/utils/systems-kit/battle';
import {
    isOutOfFight,
    wfrpOnRevived,
} from '@/systems/wfrp/rules/combat/crit/critical';
import { wfrpOnZeroHp } from '@/systems/wfrp/rules/combat/crit/on-zero-hp';
import {
    wfrpHitModel,
    wfrpHitModelFor,
} from '@/systems/wfrp/rules/combat/damage/hit-model';
import { wfrpDamage } from '@/systems/wfrp/rules/combat/damage/mitigate';
import { wfrpAttackBlocked } from '@/systems/wfrp/rules/combat/maneuvers/disarm';
import { wfrpReactionStrikeAfterAttack } from '@/systems/wfrp/rules/combat/maneuvers/reaction-markers';
import { extractWfrpAttacks } from '@/systems/wfrp/rules/combat/weapons/extract-attacks';
import { tuneWfrpReload } from '@/systems/wfrp/rules/combat/weapons/flaws';

export const WFRP_MODULE: RuleSystemDefinition = {
    key: 'wfrp',
    participant: {
        fromCharacter: [sheetScores],
        fromStored: [wfrpFromStored],
        persist: [wfrpPersist],
        persistAdded: [wfrpAddPending, wfrpAddSessionUsed],
        redactSlot: [redactWfrpSlot],
    },
    progression: {
        hpLabel: {
            prefix: textRef('gameTerms.stats.wounds'),
            chip: textRef('gameTerms.stats.wounds'),
            scale: textRef('battleDm.row.scaleWounds'),
            logChange: textRef('battleLog.details.woundsChange'),
            logLines: WFRP_HEALTH_LINES,
            buffHint: textRef('battleDm.panel.buffHintWounds'),
            debuffHint: textRef('battleDm.panel.debuffHintWounds'),
            revive: textRef('battleDm.revive.messageWounds'),
            edit: {
                hint: textRef('battleDm.tools.pHp.hintWounds'),
                less: textRef('battleDm.row.woundsMinus'),
                more: textRef('battleDm.row.woundsPlus'),
            },
        },
        maxHp: ({ characteristics, rules }) => {
            const { max, breakdown } = heroWounds(
                readCharacteristics({ characteristics }),
                rules
            );

            return { total: max, breakdown };
        },
    },
    stats: { columns: [], profile: wfrpStatProfile },
    characteristics: {
        persisted: true,
        defaults: () => structuredClone(DEFAULT_CHARACTERISTICS) as SystemData,
        isEmpty: isEmptyCharacteristics,
        sheetBlock: wfrpSheetBlock,
        reconcile: reconcileCharacteristics,
        redact: redactCharacteristics,
        initial: initialCharacteristics,
        keepForeign: (from, next) => keepForeign(from, next as Characteristics),
    },
    resources: {
        tempHp: false,
        pools: WFRP_POOLS,
        seed: (characteristics) => ({
            fortune: fortuneMax(readCharacteristics({ characteristics })),
        }),
    },
    sheetTest: {
        accepts: acceptsWfrpSheetTest,
        parseExtra: parseWfrpSheetExtra,
        spends: wfrpSheetSpends,
        staleError: wfrpSheetStaleError,
        roll: rollWfrpSheetTest,
    },
    rest: { onSession },
    conditionSet: WFRP_CONDITION_SET,
    conditions: WFRP_CONDITIONS,
    magic: {
        ...noMagic,
        targetHasTag,
        targetable: wfrpTargetable,
        targetSize: sizeOn5eScale,
    },
    advancement: WFRP_ADVANCEMENT,
    characterLog: { describe: [describeWfrpLog] },
    equipment: WFRP_EQUIPMENT,
    traits: WFRP_TRAITS,
    currency: {
        coins: COINS,
        value: { gp: 240, sp: 12, cp: 1 },
        labelKeys: {
            gp: 'wfrpEquipment.money.gc',
            sp: 'wfrpEquipment.money.ss',
            cp: 'wfrpEquipment.money.d',
        },
    },
    combat: {
        input: { assert: assertWfrpInput },
        assertAction: assertWfrpAction,
        afterAttack: [wfrpReactionStrikeAfterAttack],
        judge: 'server',
        dice: 100,
        tickCountsLostOnly: true,
        attacksOf: extractWfrpAttacks,
        tuneAttacks: tuneWfrpReload,
        participantFields: wfrpParticipantFields,
        tieBreak: (p) => participantStats(p)?.ag ?? p.abilities.dexterity,
        baseStats: wfrpBaseStats,
        initiative: wfrpInitiative,
        resolveAttack: resolveWfrpAttack,
        abortedRoll: wfrpAbortedRoll,
        details: wfrpActionDetails,
        attackTarget: wfrpAttackTarget,
        attackBlocked: wfrpAttackBlocked,
        damage: wfrpDamage,
        onZeroHp: wfrpOnZeroHp,
        autoUnconsciousAtZero: (rules) =>
            editionOf(rules).woundModel !== 'critical',
        keepsDown: isOutOfFight,
        onRevived: wfrpOnRevived,
        onDamaged: [wfrpMomentumOnDamage, wfrpCorrosiveBlood],
        turn: WFRP_TURN,
        hitModel: wfrpHitModel,
        hitModelFor: wfrpHitModelFor,
    },
    attacks: false,
    spells: false,
    items: false,
    inventory: true,
};

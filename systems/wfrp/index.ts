import { WFRP_ADVANCEMENT } from './rules/advancement';
import { woundsBreakdown, woundsMax } from './rules/characteristics/derive';
import { keepForeign } from './rules/characteristics/foreign';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
    fortuneMax,
    readCharacteristics,
} from './rules/characteristics/keys';
import {
    initialCharacteristics,
    isEmptyCharacteristics,
    reconcileCharacteristics,
    redactCharacteristics,
} from './rules/characteristics/reconcile';
import { wfrpSheetBlock } from './rules/characteristics/sheet-block';
import { assertWfrpAction } from './rules/combat/assert-action';
import { wfrpCorrosiveBlood } from './rules/combat/corrosive-blood';
import { isOutOfFight, wfrpOnRevived } from './rules/combat/critical';
import { wfrpActionDetails } from './rules/combat/details';
import { wfrpAttackBlocked } from './rules/combat/disarm';
import { extractWfrpAttacks } from './rules/combat/extract-attacks';
import { wfrpHitModel, wfrpHitModelFor } from './rules/combat/hit-model';
import { wfrpInitiative } from './rules/combat/initiative';
import { assertWfrpInput } from './rules/combat/input';
import { wfrpLoseChannelled } from './rules/combat/lose-channelled';
import { wfrpDamage } from './rules/combat/mitigate';
import { wfrpOnZeroHp } from './rules/combat/on-zero-hp';
import {
    participantStats,
    wfrpBaseStats,
    wfrpParticipantFields,
} from './rules/combat/participant';
import { wfrpReactionStrikeAfterAttack } from './rules/combat/reaction-markers';
import {
    resolveWfrpAttack,
    wfrpAbortedRoll,
    wfrpAttackTarget,
} from './rules/combat/resolve-attack';
import { wfrpFlagellantFrenzy } from './rules/combat/talent-flags';
import { wfrpVentAfterAttack } from './rules/combat/vent-after-attack';
import { tuneWfrpReload } from './rules/combat/weapon-flaws';
import { WFRP_CONDITIONS } from './rules/conditions';
import { WFRP_CONDITION_SET } from './rules/conditions/standard-set';
import { editionOf } from './rules/edition';
import { WFRP_EQUIPMENT } from './rules/equipment';
import { describeWfrpLog } from './rules/log/describe';
import { WFRP_MAGIC } from './rules/magic';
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
import { WFRP_TRAITS } from './rules/traits';
import { wfrpHatredKill } from './rules/traits/passions/kill';
import { WFRP_TURN } from './rules/turn';

import { COINS } from '@/lib/constants/inventory';
import { textRef } from '@/lib/i18n/text-ref';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const WFRP_MODULE: RuleSystemDefinition = {
    key: 'wfrp',
    participant: {
        fromStored: [wfrpFromStored],
        persist: [wfrpPersist],
        persistAdded: [wfrpAddPending, wfrpAddSessionUsed],
        redactSlot: [redactWfrpSlot],
    },
    progression: {
        levels: false,
        xpFor: () => null,
        hpLabel: {
            prefix: textRef('battle.hud.wounds'),
            chip: textRef('characters.card.wounds'),
            scale: textRef('battleDm.row.scaleWounds'),
            logChange: textRef('battleLog.details.woundsChange'),
            buffHint: textRef('battleDm.panel.buffHintWounds'),
            debuffHint: textRef('battleDm.panel.debuffHintWounds'),
            revive: textRef('battleDm.revive.messageWounds'),
        },
        maxHp: ({ characteristics }) => {
            const c = readCharacteristics({ characteristics });

            return { total: woundsMax(c), breakdown: woundsBreakdown(c) };
        },
    },
    stats: {
        columns: [
            {
                owns: [],
                fill: (rules) => ({
                    level: 1,
                    strength: 10,
                    dexterity: 10,
                    constitution: 10,
                    intelligence: 10,
                    wisdom: 10,
                    charisma: 10,
                    armorClass: 10,
                    archetype: null,
                    class: '',
                    classes: [],
                    initiative: rules.initiative.heroMin,
                    speed: 30,
                }),
            },
        ],
    },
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
    rest: { kinds: false, onSession },
    conditionSet: WFRP_CONDITION_SET,
    conditions: WFRP_CONDITIONS,
    magic: WFRP_MAGIC,
    advancement: WFRP_ADVANCEMENT,
    creation: true,
    downtime: true,
    corruption: true,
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
    identity: {
        alignments: false,
        role: textRef('wfrpAdvancement.career.title'),
    },
    combat: {
        input: { assert: assertWfrpInput },
        assertAction: assertWfrpAction,
        afterAttack: [
            wfrpVentAfterAttack,
            wfrpHatredKill,
            wfrpReactionStrikeAfterAttack,
        ],
        judge: 'server',
        dice: 100,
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
        onDamaged: [wfrpLoseChannelled, wfrpCorrosiveBlood, wfrpFlagellantFrenzy],
        turn: WFRP_TURN,
        hitModel: wfrpHitModel,
        hitModelFor: wfrpHitModelFor,
    },
    lineage: false,
    attacks: false,
    spells: true,
    items: false,
    inventory: true,
};

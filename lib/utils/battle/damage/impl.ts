import type { DamageCalculationResult } from '../types/damage-calculations';
import { ruleRow, stepRow, totalRow } from './rows';

import type { AbilityKey } from '@/lib/constants/abilities';
import { AttackType, BATTLE_CONSTANTS } from '@/lib/constants/battle';
import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import {
    collectModifiers,
    type ModifierEntry,
} from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    type BonusDieRoll,
    rollDiceBonuses,
} from '@/lib/utils/abilities/engine/core/dice-bonus';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { abilityRef } from '@/lib/utils/battle/common/terms';
import { signed } from '@/lib/utils/common/format/format';
import type { Rng } from '@/lib/utils/common/rng';
import {
    moduleVocab,
    type ModuleVocabId,
} from '@/lib/utils/rules/systems/vocab';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { DamageRow, DamageStep } from '@/types/battle/actions';
import type { TextRef } from '@/types/text';

const moduleSourcePrefixes = Object.fromEntries(
    moduleVocab('abilitySources').map((e) => [
        e.id,
        dynamicTextRef(`battleLog.damage.sources.${e.id}`),
    ])
) as Record<ModuleVocabId<'abilitySources'>, TextRef>;

const ITEM_LIKE_SOURCES: ReadonlySet<string> = new Set(
    moduleVocab('abilitySources').flatMap((e) => (e.itemLike ? [e.id] : []))
);

const BONUS_PREFIX: Record<ModifierEntry['sourceType'], TextRef> = {
    skill: textRef('battleLog.damage.sources.skill'),
    race: textRef('battleLog.damage.sources.race'),
    class: textRef('battleLog.damage.sources.class'),
    feat: textRef('battleLog.damage.sources.feat'),
    artifact: textRef('battleLog.damage.sources.artifact'),
    ...moduleSourcePrefixes,
    unit: textRef('battleLog.damage.sources.unit'),
    character: textRef('battleLog.damage.sources.character'),
    effect: textRef('battleLog.damage.sources.effect'),
    mechanic: textRef('battleLog.damage.sources.mechanic'),
    scale: textRef('battleLog.damage.sources.scale'),
    action: textRef('battleLog.damage.sources.action'),
};

interface DamageBase {
    dice: number;
    stat: number;
    statLabel: TextRef;
    flatPart: number;
    heroDicePart: number;
    heroDiceNotation?: string;
    withStat: number;
}

interface DamageBonuses {
    entries: ModifierEntry[];
    rolled: BonusDieRoll[];
    percentDamage: number;
}

export function calculateDamageWithModifiersImpl(
    attacker: BattleParticipant,
    baseDamage: number,
    statModifier: number,
    attackType: AttackType,
    context?: {
        allParticipants?: BattleParticipant[];
        additionalDamage?: Array<{ type: string; value: number }>;
        flatPart?: number;
        heroDicePart?: number;
        heroDiceNotation?: string;
        weaponDiceNotation?: string;
        actionModifiers?: StaticEffect[];
        statKey?: AbilityKey;
        targetId?: string;
        rng?: Rng;
        suppressed?: (effect: ActiveEffect) => boolean;
    }
): DamageCalculationResult {
    const flatPart = context?.flatPart ?? 0;

    const heroDicePart = context?.heroDicePart ?? 0;

    const base: DamageBase = {
        dice: baseDamage,
        stat: statModifier,
        statLabel: abilityRef(
            context?.statKey ??
                (attackType === AttackType.MELEE ? 'strength' : 'dexterity')
        ),
        flatPart,
        heroDicePart,
        heroDiceNotation: context?.heroDiceNotation,
        withStat: Math.max(
            BATTLE_CONSTANTS.MIN_DAMAGE,
            baseDamage + flatPart + heroDicePart + statModifier
        ),
    };

    const mods = collectModifiers(
        withSelf(context?.allParticipants ?? [], attacker),
        attacker.basicInfo.id,
        {
            damage: {
                kind: attackKindOf(attackType),
                targetId: context?.targetId,
                ability: context?.statKey,
            },
        },
        context?.actionModifiers,
        { suppressed: context?.suppressed }
    );

    const rolled: BonusDieRoll[] = mods.rolls.map((b) => ({
        label: b.label,
        dice: b.dice,
        value: rollDiceBonuses([b], context?.rng).total,
    }));

    const percentDamage = percentOf(base.withStat, mods.percent);

    const totalDamage = Math.max(
        0,
        Math.floor(
            base.withStat +
                percentDamage +
                mods.flat +
                rolled.reduce((acc, r) => acc + r.value, 0)
        )
    );

    return {
        baseDamage: base.withStat,
        ...bonusTotals(mods.entries),
        passiveAbilityBonus: 0,
        additionalDamage: context?.additionalDamage || [],
        totalDamage,
        breakdown: [
            ...baseRows(base),
            ...bonusRows(mods.entries),
            ...rolled.map((r) =>
                stepRow(r.label, `${signed(r.value)} (${r.dice})`)
            ),
            ruleRow(),
            totalRow(textRef('battleLog.damage.rows.sum'), totalDamage),
        ],
        steps: damageSteps(
            base,
            { entries: mods.entries, rolled, percentDamage },
            totalDamage
        ),
    };
}

const percentOf = (value: number, percent: number): number =>
    Math.floor((value * percent) / BATTLE_CONSTANTS.PERCENT_DIVISOR);

const isArtifact = (e: ModifierEntry): boolean =>
    e.sourceType === 'artifact' || ITEM_LIKE_SOURCES.has(e.sourceType);

function bonusTotals(entries: ModifierEntry[]) {
    const sum = (artifact: boolean, key: 'flat' | 'percent') =>
        entries
            .filter((e) => isArtifact(e) === artifact)
            .reduce((acc, e) => acc + e[key], 0);

    return {
        skillPercentBonus: sum(false, 'percent'),
        skillFlatBonus: sum(false, 'flat'),
        artifactPercentBonus: sum(true, 'percent'),
        artifactFlatBonus: sum(true, 'flat'),
    };
}

function baseRows(base: DamageBase): DamageRow[] {
    const { flatPart, heroDicePart, heroDiceNotation } = base;

    const rows = [
        stepRow(textRef('battleLog.damage.rows.dice'), base.dice),
        stepRow(base.statLabel, signed(base.stat)),
    ];

    if (flatPart > 0 || heroDicePart > 0) {
        const levelLabel =
            heroDicePart > 0 && heroDiceNotation
                ? textRef('battleLog.damage.rows.levelDiceNotation', {
                      dice: heroDiceNotation,
                  })
                : heroDicePart > 0
                  ? textRef('battleLog.damage.rows.levelDice')
                  : textRef('battleLog.damage.rows.level');

        rows.push(stepRow(levelLabel, `+${flatPart + heroDicePart}`));
    }

    rows.push(totalRow(textRef('battleLog.damage.rows.base'), base.withStat));

    return rows;
}

function bonusRows(entries: ModifierEntry[]): DamageRow[] {
    const rows: DamageRow[] = [];

    for (const e of entries) {
        const prefix = BONUS_PREFIX[e.sourceType];

        if (e.percent)
            rows.push(stepRow(e.label, `${signed(e.percent)}%`, prefix));

        if (e.flat) rows.push(stepRow(e.label, signed(e.flat), prefix));
    }

    return rows;
}

function damageSteps(
    base: DamageBase,
    bonuses: DamageBonuses,
    totalDamage: number
): DamageStep[] {
    // a penalty may run a step below the minimum the totals are raised to
    const steps = [
        ...baseSteps(base),
        ...bonusSteps(base.withStat, bonuses),
    ].map((s) => ({
        ...s,
        after: Math.max(BATTLE_CONSTANTS.MIN_DAMAGE, s.after),
    }));

    steps[steps.length - 1] = {
        ...steps[steps.length - 1],
        after: totalDamage,
    };

    return steps;
}

function baseSteps(base: DamageBase): DamageStep[] {
    const steps: DamageStep[] = [
        {
            label: textRef('battleLog.damage.steps.dice'),
            side: 'attacker',
            kind: 'dice',
            value: base.dice,
            after: base.dice,
        },
    ];

    let running = base.dice;

    if (base.stat !== 0) {
        running += base.stat;
        steps.push({
            label: base.statLabel,
            side: 'attacker',
            kind: 'flat',
            value: base.stat,
            after: running,
        });
    }

    const level = base.flatPart + base.heroDicePart;

    if (level > 0) {
        running += level;
        steps.push({
            label: textRef('battleLog.damage.steps.heroLevel'),
            side: 'attacker',
            kind: 'flat',
            value: level,
            after: running,
        });
    }

    return steps;
}

function bonusSteps(
    withStat: number,
    { entries, rolled, percentDamage }: DamageBonuses
): DamageStep[] {
    const steps: DamageStep[] = [];

    let percentSoFar = 0;

    for (const e of entries.filter((x) => x.percent)) {
        percentSoFar += e.percent;
        steps.push({
            label: e.label,
            side: 'attacker',
            kind: 'percent',
            value: e.percent,
            after: withStat + percentOf(withStat, percentSoFar),
            icon: e.icon,
        });
    }

    let flatSoFar = 0;

    for (const e of entries.filter((x) => x.flat)) {
        flatSoFar += e.flat;
        steps.push({
            label: e.label,
            side: 'attacker',
            kind: 'flat',
            value: e.flat,
            after: withStat + percentDamage + flatSoFar,
            icon: e.icon,
        });
    }

    for (const r of rolled) {
        flatSoFar += r.value;
        steps.push({
            label: r.label,
            side: 'attacker',
            kind: 'flat',
            value: r.value,
            after: withStat + percentDamage + flatSoFar,
        });
    }

    return steps;
}

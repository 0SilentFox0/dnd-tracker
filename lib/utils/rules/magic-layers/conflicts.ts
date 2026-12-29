import { payingScale } from './paying-scale';
import { layersInForce } from './payment';
import type { MagicPayment } from './schema';

import { isRecord } from '@/lib/utils/common/records/is-record';
import { scaleIdsOf } from '@/lib/utils/rules/scales/conflicts';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { LogLine } from '@/types/text';

/** `slots`: restores or drains one, `bonus`: adds slots or returns a budget of them */
export type MagicUse = 'slots' | 'bonus' | 'mana';

export interface MagicAbilityUse {
    name: string;
    uses: MagicUse[];
}

export interface LayerConflict {
    code:
        | 'noCounterpart'
        | 'noCopyPlace'
        | 'manaShowsScale'
        | 'noPoolForMana'
        | 'healthTooHigh'
        | 'noSlotTable'
        | 'scaleOff'
        | 'noRaise'
        | 'rollTrivial';
    names?: LogLine[];
}

export interface MagicConflictFacts {
    abilities: readonly MagicAbilityUse[];
    lowestMaxHp?: number;
    hasTable: boolean;
    /** Highest spell level of the example hero */
    top?: number;
    /** Roll bonus of the example hero; without it only a number bonus is judged */
    rollBonus?: number;
}

const DEAD: Record<MagicPayment, readonly MagicUse[]> = {
    system: [],
    mana: [],
    copies: [],
    charges: ['bonus'],
    health: ['slots', 'bonus'],
    scale: ['slots', 'bonus'],
    none: ['slots', 'bonus'],
};

function magicUse(node: Record<string, unknown>): MagicUse | undefined {
    switch (node.kind) {
        case 'restoreSpellSlot':
        case 'drainSpellSlot':
            return 'slots';
        case 'restoreSpellSlotLevels':
            return 'bonus';
        case 'modifyStat':
            return node.stat === 'spellSlots' ? 'bonus' : undefined;
        case 'changeMana':
            return 'mana';
        default:
            return undefined;
    }
}

function collect(node: unknown, found: Set<MagicUse>): void {
    if (Array.isArray(node)) {
        for (const item of node) collect(item, found);
    } else if (isRecord(node)) {
        const use = magicUse(node);

        if (use) found.add(use);

        for (const value of Object.values(node)) collect(value, found);
    }
}

export function magicUsesOf(ability: unknown): MagicUse[] {
    const found = new Set<MagicUse>();

    collect(ability, found);

    return [...found];
}

const namesOf = (
    list: readonly MagicAbilityUse[],
    dead: readonly MagicUse[]
) => [
    ...new Set(
        list
            .filter((a) => a.uses.some((u) => dead.includes(u)))
            .map((a) => a.name)
    ),
];

function trivialRoll(rules: Ruleset, facts: MagicConflictFacts): boolean {
    const { roll } = rules.magicLayers;

    if (!roll) return false;

    const bonus = typeof roll.bonus === 'number' ? roll.bonus : facts.rollBonus;

    if (bonus === undefined) return false;

    const top = Math.max(roll.fromLevel, facts.top || 9);

    const needs = Array.from(
        { length: top - roll.fromLevel + 1 },
        (_, i) => roll.atLeast + roll.perLevel * (roll.fromLevel + i) - bonus
    );

    return needs.every((n) => n <= 1) || needs.every((n) => n > 20);
}

/** Warnings about the payment of spells; saving is never blocked */
export function magicLayerConflicts(
    rules: Ruleset,
    facts: MagicConflictFacts
): LayerConflict[] {
    const { payment, shortfall, healthPrices, mana } = layersInForce(rules);

    const abilities = [
        ...facts.abilities,
        ...rules.customMechanics.list
            .filter((m) => m.enabled)
            .map((m) => ({
                name: m.name || m.ability.name,
                uses: magicUsesOf(m.ability),
            })),
    ];

    const found: LayerConflict[] = [];

    // with a weight the level tables and the campaign's roll play no part
    const weighed = !!ruleSystemOf(rules).magic.spellWeight;

    const lost = namesOf(abilities, DEAD[payment]);

    if (lost.length) found.push({ code: 'noCounterpart', names: lost });

    // copies are prepared outside a battle, so a place an aura adds there holds nothing
    const auras = payment === 'copies' ? namesOf(abilities, ['bonus']) : [];

    if (auras.length) found.push({ code: 'noCopyPlace', names: auras });

    const shown =
        payment === 'mana' && mana.max !== 'slots'
            ? scaleIdsOf(mana.max)
            : undefined;

    const secret = rules.scales.list.filter(
        (s) => s.enabled && s.visibleTo === 'dm' && shown?.has(s.id)
    );

    if (secret.length)
        found.push({ code: 'manaShowsScale', names: secret.map(scaleLabel) });

    if (payment !== 'mana') {
        const names = namesOf(abilities, ['mana']);

        if (names.length) found.push({ code: 'noPoolForMana', names });
    }

    const paysHealth =
        payment === 'health' || (shortfall === 'health' && payment !== 'none');

    if (
        !weighed &&
        paysHealth &&
        facts.lowestMaxHp !== undefined &&
        Math.max(...healthPrices.slice(0, facts.top || 9)) >= facts.lowestMaxHp
    )
        found.push({ code: 'healthTooHigh' });

    if (
        !weighed &&
        !facts.hasTable &&
        (payment === 'copies' || (payment === 'mana' && mana.max === 'slots'))
    )
        found.push({ code: 'noSlotTable' });

    if (payment === 'scale' && !payingScale(rules))
        found.push({ code: 'scaleOff' });

    if (
        !ruleSystemOf(rules).magic.tested &&
        !facts.hasTable &&
        (payment === 'mana' || payment === 'health')
    )
        found.push({ code: 'noRaise' });

    if (!weighed && trivialRoll(rules, facts))
        found.push({ code: 'rollTrivial' });

    return found;
}

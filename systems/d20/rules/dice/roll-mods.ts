import {
    attackKindOf,
    attackSourceOf,
    collectModifiers,
    feetBetween,
    type RollModUse,
    textRef,
    withinLimits,
} from '@/lib/utils/battle/kit';
import { rollDiceList, rollDie } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type {
    DamageDiceAdjust,
    DamageDiceCtx,
    ResolveAttackCtx,
    SpellAttackAdjustCtx,
} from '@/lib/utils/rules/systems/types';
import type { RollModifier } from '@/systems/d20/rules/ability-effects';
import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

type Ruleset = ResolveAttackCtx['rules'];

export type RollModRoll = 'attack' | 'save' | 'check' | 'damage';

export interface RollModEntry {
    effect: RollModifier;
    ownerId: string;
    ownerName: string;
    ownerSide: BattleParticipant['basicInfo']['side'];
    ability?: Pick<ResolvedAbility, 'key' | 'limits'>;
    label: LogLine;
}

export interface RollModScope {
    participants: BattleParticipant[];
    holderId: string;
    roll: RollModRoll;
    event?: AbilityEvent | null;
    round?: number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
}

const matchesRoll = (effect: RollModifier, roll: RollModRoll) =>
    effect.roll === roll || (effect.roll === 'd20' && roll !== 'damage');

const isLimited = (a: RollModEntry['ability']) =>
    !!a?.limits && Object.keys(a.limits).length > 0;

export function rollModsFor(s: RollModScope): RollModEntry[] {
    const holder = s.participants.find((p) => p.basicInfo.id === s.holderId);

    if (!holder) return [];

    const { entries } = collectModifiers(s.participants, s.holderId, {
        systemKind: 'rollModifier',
        event: s.event ?? null,
    });

    return entries.flatMap((e): RollModEntry[] => {
        const effect = e.effect as RollModifier | undefined;

        const owner = s.participants.find((p) => p.basicInfo.id === e.ownerId);

        if (!effect || !owner || !matchesRoll(effect, s.roll)) return [];

        if (effect.rangeFeet !== undefined && owner !== holder) {
            const feet = feetBetween(owner, holder, s.map, s.rules);

            if (feet !== null && feet > effect.rangeFeet) return [];
        }

        if (e.ability && isLimited(e.ability)) {
            if (s.round === undefined) return [];

            if (!withinLimits(owner, e.ability, s.round)) return [];
        }

        return [
            {
                effect,
                ownerId: owner.basicInfo.id,
                ownerName: owner.basicInfo.name,
                ownerSide: owner.basicInfo.side,
                ...(e.ability && { ability: e.ability }),
                label: e.label,
            },
        ];
    });
}

function spendOf(m: RollModEntry): RollModUse | null {
    const ability = m.ability;

    if (!ability || !isLimited(ability)) return null;

    const pool = ability.limits?.pool;

    return {
        ownerId: m.ownerId,
        abilityKey: ability.key,
        ...(pool && { pool }),
    };
}

function lineOf(
    mode: RollModifier['mode'],
    m: RollModEntry,
    before: string | number,
    after: string | number
): LogLine {
    return textRef(`battleD20.rollMods.${mode}`, {
        who: m.ownerName,
        ability: m.label,
        before,
        after,
    });
}

function claim(m: RollModEntry, spent: Set<string>): boolean {
    const key = m.ability?.key;

    if (key === undefined) return true;

    if (spent.has(key)) return false;

    spent.add(key);

    return true;
}

function trackerOf(mods: RollModEntry[]) {
    const uses: RollModUse[] = [];

    const lines: LogLine[] = [];

    const spent = new Set<string>();

    return {
        uses,
        lines,
        spent,
        record: (m: RollModEntry) => {
            const u = spendOf(m);

            if (u) uses.push(u);
        },
        ofMode: (mode: RollModifier['mode']) =>
            mods.filter((m) => m.effect.mode === mode),
    };
}

const sumOf = (r: number[]) => r.reduce((a, b) => a + b, 0);

export function applyDamageRollMods(i: {
    rolls: number[];
    slots: number[];
    mods: RollModEntry[];
    rng: Rng;
}): { rolls: number[]; rerolled: boolean; uses: RollModUse[]; lines: LogLine[] } {
    let rolls = i.rolls;

    let rerolled = false;

    const { uses, lines, spent, record, ofMode } = trackerOf(i.mods);

    for (const m of ofMode('reroll')) {
        const below = m.effect.below ?? 0;

        if (!rolls.some((r) => r <= below) || !claim(m, spent)) continue;

        const next = rolls.map((r, idx) =>
            r <= below && i.slots[idx] ? rollDie(i.slots[idx], i.rng) : r
        );

        lines.push(lineOf('reroll', m, rolls.join('+'), next.join('+')));
        rolls = next;
        rerolled = true;
        record(m);
    }

    for (const m of ofMode('keepHigher')) {
        if (!rolls.length || !claim(m, spent)) continue;

        const second = rolls.map((_, idx) =>
            i.slots[idx] ? rollDie(i.slots[idx], i.rng) : 0
        );

        if (sumOf(second) > sumOf(rolls)) {
            lines.push(lineOf('keepHigher', m, sumOf(rolls), sumOf(second)));
            rolls = second;
            rerolled = true;
            record(m);
        }
    }

    for (const m of ofMode('floor')) {
        const min = m.effect.min ?? 1;

        const next = rolls.map((r, idx) => {
            const lowest = Math.min(min, i.slots[idx] ?? min);

            return r < lowest ? lowest : r;
        });

        if (next.every((r, idx) => r === rolls[idx]) || !claim(m, spent))
            continue;

        lines.push(lineOf('floor', m, rolls.join('+'), next.join('+')));
        rolls = next;
        record(m);
    }

    return { rolls, rerolled, uses, lines };
}

export function applyD20RollMods(i: {
    roll: Exclude<RollModRoll, 'damage'>;
    natural: number;
    total: number;
    needed: number;
    locked: boolean;
    holder: BattleParticipant;
    mods: RollModEntry[];
    rng: Rng;
}): {
    natural: number;
    total: number;
    success: boolean;
    forced: boolean;
    uses: RollModUse[];
    lines: LogLine[];
} {
    let { natural, total } = i;

    let success = total >= i.needed;

    let forced = false;

    const { uses, lines, spent, record, ofMode } = trackerOf(i.mods);

    if (i.roll !== 'attack') {
        for (const m of ofMode('reroll')) {
            if (success || natural > (m.effect.below ?? 20) || !claim(m, spent))
                continue;

            const next = rollDie(20, i.rng);

            lines.push(lineOf('reroll', m, natural, next));
            total += next - natural;
            natural = next;
            success = total >= i.needed;
            record(m);
        }
    }

    if (i.roll === 'check') {
        for (const m of ofMode('floor')) {
            const min = m.effect.min ?? 1;

            if (natural >= min || !claim(m, spent)) continue;

            lines.push(lineOf('floor', m, natural, min));
            total += min - natural;
            natural = min;
            success = total >= i.needed;
            record(m);
        }
    }

    for (const m of ofMode('missToHit')) {
        if (
            i.locked ||
            success ||
            i.needed - total > (m.effect.maxMiss ?? Infinity) ||
            !claim(m, spent)
        )
            continue;

        lines.push(lineOf('missToHit', m, total, i.needed));
        success = true;
        forced = true;
        record(m);
    }

    const flips = ofMode('addDice').filter(
        (m) => m.effect.dice && !i.locked
    );

    const maxOf = (dice: string) => {
        const [n, d] = dice.split('d').map(Number);

        return n * d;
    };

    for (const m of flips) {
        if (success || m.ownerSide !== i.holder.basicInfo.side) continue;

        const dice = m.effect.dice ?? '';

        if (total + maxOf(dice) < i.needed || spent.has(m.ability?.key ?? ''))
            continue;

        const bonus = sumOf(rollDiceList(dice, i.rng));

        if (total + bonus < i.needed) continue;

        claim(m, spent);
        lines.push(lineOf('addDice', m, total, total + bonus));
        total += bonus;
        success = true;
        record(m);
    }

    for (const m of flips) {
        if (!success || forced || m.ownerSide === i.holder.basicInfo.side)
            continue;

        const dice = m.effect.dice ?? '';

        if (total - maxOf(dice) >= i.needed || spent.has(m.ability?.key ?? ''))
            continue;

        const penalty = sumOf(rollDiceList(dice, i.rng));

        if (total - penalty >= i.needed) continue;

        claim(m, spent);
        lines.push(lineOf('addDice', m, total, total - penalty));
        total -= penalty;
        success = false;
        record(m);
    }

    return { natural, total, success, forced, uses, lines };
}

const attackEvent = (
    holderId: string,
    targetId: string,
    attack: BattleAttack
): AbilityEvent => ({
    type: 'attack',
    phase: 'before',
    actorId: holderId,
    targetId,
    attackKind: attackKindOf(attack.type),
    ...attackSourceOf(attack),
});

export function adjustDamageDice(c: DamageDiceCtx): DamageDiceAdjust {
    const mods = rollModsFor({
        participants: c.participants,
        holderId: c.attackerId,
        roll: 'damage',
        event: {
            type: 'hit',
            actorId: c.attackerId,
            targetId: c.targetId,
            attackKind: attackKindOf(c.attack.type),
            ...attackSourceOf(c.attack),
            damage: 0,
            damageType: c.attack.damageType,
            ...(c.attack.traits?.length && { attackTraits: c.attack.traits }),
        },
        round: c.round,
        map: c.map,
        rules: c.rules,
    });

    return applyDamageRollMods({
        rolls: c.rolls,
        slots: c.slots,
        mods,
        rng: c.rng,
    });
}

export function adjustSpellAttack(c: SpellAttackAdjustCtx) {
    const none = { hit: c.hit, total: c.total, uses: [], lines: [] };

    const holder = c.participants.find((p) => p.basicInfo.id === c.casterId);

    if (!holder || c.locked) return none;

    const mods = rollModsFor({
        participants: c.participants,
        holderId: c.casterId,
        roll: 'attack',
        event: {
            type: 'attack',
            phase: 'before',
            actorId: c.casterId,
            targetId: c.targetId,
            attackKind: c.attackKind,
        },
        round: c.round,
        map: c.map,
        rules: c.rules,
    });

    const r = applyD20RollMods({
        roll: 'attack',
        natural: c.natural,
        total: c.total,
        needed: c.ac,
        locked: false,
        holder,
        mods,
        rng: c.rng,
    });

    return { hit: r.success, total: r.total, uses: r.uses, lines: r.lines };
}

export function adjustAttackRoll(c: {
    participants: BattleParticipant[];
    holder: BattleParticipant;
    targetId: string;
    attack: BattleAttack;
    natural: number;
    total: number;
    needed: number;
    locked: boolean;
    rng: Rng;
    round?: number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
}) {
    const mods = rollModsFor({
        participants: c.participants,
        holderId: c.holder.basicInfo.id,
        roll: 'attack',
        event: attackEvent(c.holder.basicInfo.id, c.targetId, c.attack),
        round: c.round,
        map: c.map,
        rules: c.rules,
    });

    return applyD20RollMods({
        roll: 'attack',
        natural: c.natural,
        total: c.total,
        needed: c.needed,
        locked: c.locked,
        holder: c.holder,
        mods,
        rng: c.rng,
    });
}

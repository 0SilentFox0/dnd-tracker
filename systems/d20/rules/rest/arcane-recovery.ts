import {
    type ArcaneRecoveryPicks,
    MANA_PICK,
    pickedLevels,
} from './picked-levels';

import { resolveFlat } from '@/lib/utils/battle/kit';
import {
    copyKey,
    MANA_KEY,
    paysWithoutSlots,
    priceOf,
} from '@/lib/utils/systems-kit/hero';
import type { BattleParticipant } from '@/types/battle';
import type { CharacterResources } from '@/types/characters/state';

const COPY_PREFIX = copyKey(0, '').slice(0, -'0:'.length);

export interface ArcaneRecoveryOffer {
    key: string;
    budget: number;
    maxSlotLevel: number;
    used: boolean;
    slots: { level: number; spent: number }[];
    /** Paid by mana: what one use gives back now; there are no levels to pick */
    mana?: number;
    /** Paid by copies: the spent ones to choose from, keyed "level:spell" */
    copies?: { key: string; level: number; spell: string; spent: number }[];
}

/** The part of the offer the sheet shows */
export type ArcaneRecoveryView = Omit<ArcaneRecoveryOffer, 'key'>;

export type ArcaneRecoveryFailure =
    | 'used'
    | 'empty'
    | 'level'
    | 'notSpent'
    | 'budget';

export type ArcaneRecoveryResult =
    | { ok: true; resources: CharacterResources }
    | { ok: false; reason: ArcaneRecoveryFailure };

export function arcaneRecoveryOffer(
    p: BattleParticipant,
    r: Pick<CharacterResources, 'slotsSpent' | 'charges'>
): ArcaneRecoveryOffer | null {
    for (const a of p.battleData.resolvedAbilities) {
        const effect = a.effects.find(
            (e) => e.kind === 'restoreSpellSlotLevels'
        );

        if (effect?.kind !== 'restoreSpellSlotLevels') continue;

        const max = effect.maxSlotLevel;

        const base = {
            key: a.key,
            budget: Math.max(0, resolveFlat(effect.budget, p)),
            maxSlotLevel: max,
            used: (r.charges?.[a.key]?.used ?? 0) > 0,
        };

        if (paysWithoutSlots(p)) return reserveOffer(p, r, base);

        const slots = Object.entries(r.slotsSpent ?? {})
            .filter(([k, n]) => /^\d+$/.test(k) && Number(k) <= max && n > 0)
            .map(([k, n]) => ({ level: Number(k), spent: n }))
            .sort((x, y) => x.level - y.level);

        return { ...base, slots };
    }

    return null;
}

/** Mana and copies have something to give back; the other payments get no offer */
function reserveOffer(
    p: BattleParticipant,
    r: Pick<CharacterResources, 'charges'>,
    base: Omit<ArcaneRecoveryOffer, 'slots'>
): ArcaneRecoveryOffer | null {
    const { layer } = p.spellcasting;

    if (layer?.pay === 'mana')
        return {
            ...base,
            slots: [],
            mana: Math.min(
                base.budget * priceOf(layer, { level: 1 }, 1).pay,
                r.charges?.[MANA_KEY]?.used ?? 0
            ),
        };

    if (layer?.pay !== 'copies') return null;

    const copies = Object.keys(p.battleData.pools ?? {})
        .flatMap((key) => {
            const [level, ...id] = key.startsWith(COPY_PREFIX)
                ? key.slice(COPY_PREFIX.length).split(':')
                : [];

            const spent = r.charges?.[key]?.used ?? 0;

            return level && Number(level) <= base.maxSlotLevel && spent > 0
                ? [
                      {
                          key: `${level}:${id.join(':')}`,
                          level: Number(level),
                          spell: layer.spells?.[id.join(':')]?.name ?? '',
                          spent,
                      },
                  ]
                : [];
        })
        .sort((x, y) => x.level - y.level);

    return { ...base, slots: [], copies };
}

function withUsedReturned(
    charges: CharacterResources['charges'],
    back: readonly (readonly [string, number])[]
): NonNullable<CharacterResources['charges']> {
    const next = { ...charges };

    for (const [key, amount] of back) {
        const charge = next[key];

        if (!charge) continue;

        if (charge.used > amount)
            next[key] = { ...charge, used: charge.used - amount };
        else delete next[key];
    }

    return next;
}

function applyToReserve(
    r: CharacterResources,
    offer: ArcaneRecoveryOffer,
    picks: [string, number][]
): ArcaneRecoveryResult {
    let back: [string, number][];

    if (offer.mana !== undefined) {
        if (picks.length !== 1 || picks[0][0] !== MANA_PICK)
            return { ok: false, reason: 'level' };

        if (offer.mana <= 0) return { ok: false, reason: 'notSpent' };

        back = [[MANA_KEY, offer.mana]];
    } else {
        const spent = new Map(offer.copies?.map((c) => [c.key, c.spent]));

        if (picks.some(([k, n]) => !spent.has(k) || !Number.isInteger(n)))
            return { ok: false, reason: 'level' };

        if (picks.some(([k, n]) => n > (spent.get(k) ?? 0)))
            return { ok: false, reason: 'notSpent' };

        if (pickedLevels(Object.fromEntries(picks)) > offer.budget)
            return { ok: false, reason: 'budget' };

        back = picks.map(([k, n]) => [`${COPY_PREFIX}${k}`, n]);
    }

    return {
        ok: true,
        resources: {
            ...r,
            charges: {
                ...withUsedReturned(r.charges, back),
                [offer.key]: { used: 1, rest: 'long' },
            },
        },
    };
}

export function applyArcaneRecovery(
    r: CharacterResources,
    offer: ArcaneRecoveryOffer,
    picks: ArcaneRecoveryPicks
): ArcaneRecoveryResult {
    if (offer.used) return { ok: false, reason: 'used' };

    const entries = Object.entries(picks).filter(([, n]) => n > 0);

    if (entries.length === 0) return { ok: false, reason: 'empty' };

    if (offer.mana !== undefined || offer.copies)
        return applyToReserve(r, offer, entries);

    if (
        entries.some(
            ([k, n]) =>
                !/^\d+$/.test(k) ||
                Number(k) < 1 ||
                Number(k) > offer.maxSlotLevel ||
                !Number.isInteger(n)
        )
    )
        return { ok: false, reason: 'level' };

    const spent = r.slotsSpent ?? {};

    if (entries.some(([k, n]) => n > (spent[k] ?? 0)))
        return { ok: false, reason: 'notSpent' };

    if (pickedLevels(Object.fromEntries(entries)) > offer.budget)
        return { ok: false, reason: 'budget' };

    const slotsSpent = { ...spent };

    for (const [k, n] of entries) {
        if (slotsSpent[k] - n > 0) slotsSpent[k] -= n;
        else delete slotsSpent[k];
    }

    return {
        ok: true,
        resources: {
            ...r,
            slotsSpent,
            charges: { ...r.charges, [offer.key]: { used: 1, rest: 'long' } },
        },
    };
}

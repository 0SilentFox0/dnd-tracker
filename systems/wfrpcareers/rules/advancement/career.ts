import { isAdvancedSkill } from './canon';
import { CAREER_ADVANCE_XP } from './canon-tracks';
import type { AdvancementRules } from './rules';
import { advanceModFor, type PurchaseMods } from './talent-mods';

import type { Characteristics, LedgerEntry } from '@/systems/wfrp/rules/public';
import type {
    CareerChange,
    CareerSnapshot,
    CareerState,
} from '@/systems/wfrpcareers/rules/state';

export type CareerTierDef = {
    name: string;
    status?: string;
    /** Skill of the Income Endeavour, set on the first level (p199) */
    earningSkill?: string;
    characteristics: string[];
    skills: string[];
    talents: string[];
    trappings: string[];
};

export type CareerCtx = { state: CareerState; tiers: CareerTierDef[] };

export type CareerAdvanceResult =
    | { ok: true; next: Characteristics }
    | {
          ok: false;
          error: 'NO_CAREER' | 'MAX_TIER' | 'TICKS_MISSING' | 'INSUFFICIENT_XP';
      };

/** XP price of Advance Career / Change Career (canon5e); undefined = free */
export type CareerCharge = { cost: number; available: number };

export { CAREER_ADVANCE_XP };

export const CAREER_CHANGE_SAME_CLASS_XP = 100;

export const CAREER_CHANGE_OTHER_CLASS_XP = 200;

export const careerChangeCost = (
    fromClass: string | null | undefined,
    toClass: string | null | undefined
): number =>
    fromClass && toClass && fromClass === toClass
        ? CAREER_CHANGE_SAME_CLASS_XP
        : CAREER_CHANGE_OTHER_CLASS_XP;

export type PricedKind = Exclude<LedgerEntry['kind'], 'spell'>;

export const tickKey = (kind: LedgerEntry['kind'], key: string) =>
    `${kind}:${key}`;

/** A skill key matches a career list entry exactly or by its group prefix (`lore:x` ~ `lore`) */
export const skillListed = (list: string[], key: string) =>
    list.includes(key) || list.includes(key.split(':')[0]);

const listed = (
    tier: CareerTierDef,
    kind: PricedKind,
    key: string
) => {
    const list =
        kind === 'characteristic'
            ? tier.characteristics
            : kind === 'skill'
              ? tier.skills
              : tier.talents;

    return kind === 'skill' ? skillListed(list, key) : list.includes(key);
};

// WFRP 4e: the current tier and all earlier tiers of the career are in-career
export const inCareer = (
    ctx: CareerCtx,
    kind: PricedKind,
    key: string
): boolean =>
    ctx.tiers.slice(0, ctx.state.tier).some((tier) => listed(tier, kind, key));

const snapshotOf = (career: CareerState): CareerSnapshot => ({
    careerId: career.careerId,
    tier: career.tier,
    ticks: career.ticks,
    ...(career.standingLoss ? { standingLoss: career.standingLoss } : {}),
});

const ledgerTopOf = (c: Characteristics) => c.ledger.at(-1)?.id ?? null;

const changeOf = (c: Characteristics, cost: number): CareerChange => ({
    ...(c.career && { from: snapshotOf(c.career) }),
    cost,
    ledgerTop: ledgerTopOf(c),
});

/** Every change but the first free career leaves an undo record for `planCareerRevert` */
export const planCareerSet = (
    c: Characteristics,
    careerId: string,
    cost = 0
): Characteristics => ({
    ...c,
    spentArchived: c.spentArchived + cost,
    career: {
        careerId,
        tier: 1,
        ticks: [],
        ...((c.career || cost > 0) && { lastChange: changeOf(c, cost) }),
    },
});

export type CareerRevertResult =
    | { ok: true; next: Characteristics }
    | { ok: false; error: 'NOTHING_TO_REVERT' | 'STALE' };

/** Undo the last career change while nothing was bought after it; refunds the XP */
export function planCareerRevert(c: Characteristics): CareerRevertResult {
    const change = c.career?.lastChange;

    if (!change) return { ok: false, error: 'NOTHING_TO_REVERT' };

    if (change.ledgerTop !== ledgerTopOf(c))
        return { ok: false, error: 'STALE' };

    const { career: _career, ...rest } = c;

    return {
        ok: true,
        next: {
            ...rest,
            spentArchived: Math.max(0, c.spentArchived - change.cost),
            ...(change.from && { career: change.from }),
        },
    };
}

export function planCareerAdvance(
    c: Characteristics,
    rules: AdvancementRules,
    opts: { force: boolean; charge?: CareerCharge }
): CareerAdvanceResult {
    const career = c.career;

    if (!career) return { ok: false, error: 'NO_CAREER' };

    if (career.tier === 4) return { ok: false, error: 'MAX_TIER' };

    if (
        !opts.force &&
        career.ticks.length < rules.career.ticksRequired[career.tier - 1]
    )
        return { ok: false, error: 'TICKS_MISSING' };

    const charge = opts.force ? undefined : opts.charge;

    if (charge && charge.available < charge.cost)
        return { ok: false, error: 'INSUFFICIENT_XP' };

    const { standingLoss: _loss, lastChange: _last, ...kept } = career;

    return {
        ok: true,
        next: {
            ...c,
            spentArchived: c.spentArchived + (charge?.cost ?? 0),
            career: {
                ...kept,
                tier: (career.tier + 1) as CareerState['tier'],
                ticks: [],
                lastChange: changeOf(c, charge?.cost ?? 0),
            },
        },
    };
}

export type TrappingTickResult =
    | { ok: true; next: Characteristics }
    | { ok: false; error: 'NO_CAREER' | 'MAX_TIER' | 'NOT_LISTED' | 'ALREADY' };

export const trappingTickKey = (name: string) =>
    `trapping:${name.trim().toLowerCase()}`.slice(0, 100);

/** Acquiring a trapping of the next career level ticks one tracker box (p191); `ticked: false` takes the tick off */
export function planTrappingTick(
    c: Characteristics,
    tiers: CareerTierDef[],
    name: string,
    ticked = true
): TrappingTickResult {
    const career = c.career;

    if (!career) return { ok: false, error: 'NO_CAREER' };

    if (career.tier === 4) return { ok: false, error: 'MAX_TIER' };

    const key = trappingTickKey(name);

    if (!tiers[career.tier]?.trappings.some((t) => trappingTickKey(t) === key))
        return { ok: false, error: 'NOT_LISTED' };

    if (ticked && career.ticks.includes(key))
        return { ok: false, error: 'ALREADY' };

    const ticks = ticked
        ? [...career.ticks, key]
        : career.ticks.filter((t) => t !== key);

    return { ok: true, next: { ...c, career: { ...career, ticks } } };
}

export type CareerPrice = { cost: number; outOfCareer: number | null };

/** `xpTables: canon5e`: outside the career only characteristics and basic skills are for sale (p44, p197) */
export const closedOutOfCareer = (
    kind: PricedKind,
    key: string,
    { outOfCareer }: CareerPrice
): boolean =>
    outOfCareer !== null &&
    (kind === 'talent' || (kind === 'skill' && isAdvancedSkill(key)));

export function careerPrice(
    ctx: CareerCtx | undefined,
    rules: AdvancementRules,
    kind: PricedKind,
    key: string,
    base: number,
    mods?: PurchaseMods
): CareerPrice {
    const mod = advanceModFor(mods, kind, key);

    if (mod?.flatCost !== undefined)
        return { cost: mod.flatCost, outOfCareer: null };

    if (!ctx || mod?.inCareer || inCareer(ctx, kind, key))
        return { cost: base, outOfCareer: null };

    return {
        cost: Math.round(base * rules.career.outOfCareerMultiplier),
        outOfCareer: rules.career.outOfCareerMultiplier,
    };
}

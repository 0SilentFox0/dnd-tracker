import {
    beginningTrappings,
    type CareerClass,
    type StartingItem,
    type StartingTrapping,
    startingWealthOf,
} from './trappings';

import type { Rng } from '@/lib/utils/common/rng';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    type SpeciesProfile,
} from '@/systems/wfrp/rules/public';
import {
    skillListed,
    trappingTickKey,
} from '@/systems/wfrpcareers/rules/advancement/career';
import type { CoinAmount } from '@/systems/wfrpcareers/rules/status';

/** Book p38-40: +6 / +3 over the career's level-1 characteristics for a rolled / rearranged set, 0 for free */
export const DISTRIBUTION_CAP = { rolled: 6, rearranged: 3, free: 0 } as const;

export const CAREER_SKILL_PURCHASES = 8;

export const SKILL_PURCHASE_CAP = 3;

/** All 8, or as many as fit when the career lists few skills: a species pick already takes one of the three */
export const careerPurchasesDue = (
    skills: readonly string[],
    speciesSkills: readonly string[] = []
) =>
    Math.min(
        CAREER_SKILL_PURCHASES,
        [...new Set(skills)].reduce(
            (room, skill) =>
                room +
                SKILL_PURCHASE_CAP -
                (speciesSkills.includes(skill) ? 1 : 0),
            0
        )
    );

/** Species languages start fluent: 6 purchases (+30), outside the per-skill cap */
export const LANGUAGE_PURCHASES = 6;

/** Free point range per characteristic under canon5e (p38) */
export const CANON_FREE_POINT_MAX = 16;

/** Trappings of the second level a kept career roll grants (p36): rolled 2, chosen 1, free 0 */
export const BONUS_TRAPPINGS = { rolled: 2, choice: 1, free: 0 } as const;

export type CareerTier1 = {
    classKey?: CareerClass;
    status?: string;
    /** Trappings of Career Level 2 */
    nextTrappings?: string[];
    characteristics: string[];
    skills: string[];
    talents: string[];
    trappings: string[];
};

export type CanonPicks = {
    /** The species came from the Species Table and the first result was kept */
    speciesRolled?: boolean;
    distribution?: Partial<Record<CharacteristicKey, number>>;
    speciesSkills?: string[];
    /** One pick per `profile.talentChoices` group, in group order */
    speciesTalents?: string[];
    careerSkills?: Record<string, number>;
    careerTalent?: string;
    careerTrappings?: string[];
};

export type CanonCtx = {
    step: number;
    tier1: Record<string, CareerTier1>;
    rng?: Rng;
};

export type CanonPlan = {
    bonus: Partial<Record<CharacteristicKey, number>>;
    skillAdvances: Record<string, number>;
    careerTalent?: string;
    speciesTalents: string[];
    /** What everyone and the class begin with */
    kit: StartingTrapping[];
    /** What the career names itself */
    items: StartingItem[];
    wealth: CoinAmount;
    ticks: string[];
    fate: number;
    fortune?: number;
};

const isKey = (k: string): k is CharacteristicKey =>
    (CHARACTERISTIC_KEYS as readonly string[]).includes(k);

function distributionOf(
    picks: CanonPicks,
    mode: 'rolled' | 'rearranged' | 'free',
    tier1: CareerTier1,
    errors: string[]
) {
    const entries = Object.entries(picks.distribution ?? {}).filter(
        ([, v]) => v !== 0
    );

    const bonus: Partial<Record<CharacteristicKey, number>> = {};

    let sum = 0;

    for (const [k, v] of entries) {
        if (
            !isKey(k) ||
            !tier1.characteristics.includes(k) ||
            !Number.isInteger(v) ||
            (v as number) < 0
        ) {
            errors.push('STATS_DISTRIBUTION');

            continue;
        }

        bonus[k] = v as number;
        sum += v as number;
    }

    if (sum > DISTRIBUTION_CAP[mode]) errors.push('STATS_DISTRIBUTION');

    return bonus;
}

function checkSpecies(
    picks: CanonPicks,
    profile: SpeciesProfile,
    errors: string[],
    purchases: Record<string, number>
) {
    const speciesSkills = picks.speciesSkills ?? [];

    const speciesPicks = profile.skillPicks;

    if (
        speciesPicks &&
        (speciesSkills.length !== speciesPicks.count ||
            new Set(speciesSkills).size !== speciesSkills.length ||
            speciesSkills.some((s) => !speciesPicks.options.includes(s)))
    )
        errors.push('SPECIES_SKILLS');

    if (!speciesPicks && speciesSkills.length) errors.push('SPECIES_SKILLS');

    for (const s of speciesSkills) purchases[s] = (purchases[s] ?? 0) + 1;

    const groups = profile.talentChoices ?? [];

    const speciesTalents = picks.speciesTalents ?? [];

    if (
        speciesTalents.length !== groups.length ||
        groups.some((g, i) => !g.includes(speciesTalents[i]))
    )
        errors.push('SPECIES_TALENTS');

    return { groups, speciesTalents };
}

function checkCareerSkills(
    { careerSkills = {}, speciesSkills }: CanonPicks,
    tier1: CanonCtx['tier1'][string],
    errors: string[],
    purchases: Record<string, number>
) {
    let spent = 0;

    for (const [skill, n] of Object.entries(careerSkills)) {
        if (
            !skillListed(tier1.skills, skill) ||
            !Number.isInteger(n) ||
            n < 0
        ) {
            errors.push('CAREER_SKILLS');

            continue;
        }

        spent += n;
        purchases[skill] = (purchases[skill] ?? 0) + n;
    }

    // the specialisations of a listed group may take more than its own row has room for
    if (
        spent < careerPurchasesDue(tier1.skills, speciesSkills) ||
        spent > CAREER_SKILL_PURCHASES
    )
        errors.push('CAREER_SKILLS');
}

export function planCanon(
    picks: CanonPicks,
    ctx: CanonCtx,
    input: {
        profile: SpeciesProfile;
        careerId: string;
        careerMode: 'rolled' | 'choice' | 'free';
        statsMode: 'rolled' | 'rearranged' | 'free';
    },
    errors: string[]
): CanonPlan | null {
    const { profile, careerId, statsMode } = input;

    const purchases: Record<string, number> = {};

    const { groups, speciesTalents } = checkSpecies(
        picks,
        profile,
        errors,
        purchases
    );

    const tier1 = ctx.tier1[careerId];

    if (!tier1) {
        errors.push('CAREER_UNKNOWN');

        return null;
    }

    const bonus = distributionOf(picks, statsMode, tier1, errors);

    checkCareerSkills(picks, tier1, errors, purchases);

    if (Object.values(purchases).some((n) => n > SKILL_PURCHASE_CAP))
        errors.push('SKILL_CAP');

    const talent = picks.careerTalent;

    if (
        tier1.talents.length > 0 &&
        (!talent || !tier1.talents.includes(talent))
    )
        errors.push('TALENT_CAREER');

    const bonusTrappings = picks.careerTrappings ?? [];

    const nextTrappings = tier1.nextTrappings ?? [];

    if (
        bonusTrappings.length > BONUS_TRAPPINGS[input.careerMode] ||
        new Set(bonusTrappings).size !== bonusTrappings.length ||
        bonusTrappings.some((t) => !nextTrappings.includes(t))
    )
        errors.push('TRAPPINGS_BONUS');

    const skillAdvances: Record<string, number> = {};

    for (const lang of profile.languages ?? [])
        skillAdvances[lang] = LANGUAGE_PURCHASES * ctx.step;

    for (const [k, n] of Object.entries(purchases))
        skillAdvances[k] = (skillAdvances[k] ?? 0) + n * ctx.step;

    const first = input.careerMode === 'rolled' && statsMode === 'rolled';

    const speciesBonus = picks.speciesRolled ? 1 : 0;

    const fateBonus = picks.speciesRolled && first ? 1 : 0;

    const fortuneBase = profile.fortune ?? profile.fate;

    const rng = ctx.rng ?? Math.random;

    return {
        bonus,
        skillAdvances,
        kit: beginningTrappings(tier1.classKey, rng),
        items: [...tier1.trappings, ...bonusTrappings].map((name) => ({
            name,
            quantity: 1,
        })),
        wealth: startingWealthOf(tier1.status, rng),
        ticks: bonusTrappings.map(trappingTickKey),
        speciesTalents: groups.length ? speciesTalents : [],
        careerTalent:
            talent && tier1.talents.includes(talent) ? talent : undefined,
        fate: profile.fate + fateBonus,
        ...((profile.fortune !== undefined || speciesBonus) && {
            fortune: fortuneBase + speciesBonus,
        }),
    };
}

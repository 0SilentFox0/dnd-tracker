import { type Ruleset } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import {
    type Characteristics,
    editionOf,
    type WfrpRulesRef,
} from '@/systems/wfrp/rules/public';
import { type CareerState } from '@/systems/wfrpcareers/rules/public';
import { type CoinAmount } from '@/systems/wfrpcareers/rules/public';
import { type PeriodCareer } from '@/systems/wfrpdowntime/rules/career-duty';
import type { EndeavourOutcome } from '@/systems/wfrpdowntime/rules/endeavours';
import type {
    DowntimeState,
    EndeavourSummary,
    PeriodSnapshot,
    PeriodSummary,
} from '@/systems/wfrpdowntime/rules/types';
import type { Ability } from '@/types/abilities';
import type { CharacterResources } from '@/types/characters/state';

export type PeriodHero = {
    id: string;
    resources: CharacterResources;
    characteristics: Characteristics;
    maxHp: number;
    status?: string | null;
    career?: PeriodCareer;
    /** Passive abilities of the hero's talents, repeated per rank */
    talentAbilities?: Ability[];
};

export type PeriodPresets = {
    endeavour?: number;
    ailments?: number[];
    event?: number;
};

export type PeriodInput = {
    heroes: PeriodHero[];
    days: number;
    rules: Pick<Ruleset, 'tables'> & WfrpRulesRef;
    rng: Rng;
    periodId: string;
    now: string;
    presets?: Record<string, PeriodPresets>;
};

export type PlannedHero = {
    id: string;
    resources: CharacterResources;
    characteristics: Characteristics & { downtime: DowntimeState };
    coins?: CoinAmount;
    summary: PeriodSummary;
};

export type Outcome = {
    summary?: EndeavourSummary;
    result: EndeavourOutcome;
};

export type Duty = {
    career?: CareerState;
    coins?: CoinAmount;
    hardlyWorking?: boolean;
    burden?: PeriodSummary['burden'];
};

export type Tallies = {
    outcomes: Map<string, Outcome[]>;
    tendBonus: Map<string, { heal: number; days: number }>;
    tendFumbles: Map<string, number>;
};

export type Ctx = Tallies & {
    input: PeriodInput;
    edition: ReturnType<typeof editionOf>;
    canon: boolean;
};

export type Finish = {
    h: PeriodHero;
    prev: DowntimeState;
    duty: Duty;
    before: PeriodSnapshot['before'];
};

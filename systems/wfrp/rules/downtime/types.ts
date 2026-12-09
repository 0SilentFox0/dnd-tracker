import type { PercentileOutcome } from '../percentile/resolve';

import type { Coin } from '@/lib/constants/inventory';
import type { WfrpConditionKey } from '@/systems/wfrp/constants/conditions';
import type { LogLine } from '@/types/text';

/** Mirror of `CareerSnapshot` (characteristics/keys imports this file) */
export type CareerMark = {
    careerId: string;
    tier: 1 | 2 | 3 | 4;
    ticks: string[];
    standingLoss?: number;
};

export type AilmentKind = 'festering' | 'disease' | 'injury';

export type Ailment = {
    id: string;
    kind: AilmentKind;
    daysLeft: number;
    label: string;
};

export type EndeavourKind = 'earn' | 'train' | 'tend' | 'rest' | 'custom';

export type Endeavour =
    | {
          kind: 'earn';
          params: (
              | { skill: 'trade'; spec: string }
              | { skill: 'charm' }
          ) & { criminal?: true };
      }
    | {
          kind: 'train';
          params: { kind: 'characteristic' | 'skill'; key: string };
      }
    | { kind: 'tend'; params: { patientId: string } }
    | { kind: 'rest'; params: Record<string, never> }
    | { kind: 'custom'; params: { text: string } };

export type TrainingCredit = {
    kind: 'characteristic' | 'skill';
    key: string;
    discount: number;
};

export type TestOutcome = {
    roll: number;
    target: number;
    sl: number;
    outcome: PercentileOutcome;
};

export type CoinAmount = { coin: Coin; amount: number };

export type EndeavourSummary = {
    kind: EndeavourKind;
    test?: TestOutcome;
    coins?: CoinAmount;
    discount?: number;
    patientId?: string;
    skipped?: 'patientAbsent';
    /** Wounds a fumbled Heal inflicted on the patient */
    fumbleWounds?: number;
    /** Talents that changed this endeavour */
    talents?: string[];
};

export type PeriodSummary = {
    skipped?: 'dead' | 'incapacitated';
    healed: number;
    /** Hardly Working: no Income taken, one coin granted (p199) */
    hardlyWorking?: boolean;
    /** Burdens of Power: Earning Test of a top-level hero who skipped Income (p196) */
    burden?: { test: TestOutcome; lost?: 'standing' | 'tier' };
    /** Wounds regained by the daily Endurance tests after period losses (p170) */
    recovered?: number;
    endeavour?: EndeavourSummary;
    /** 5e canon: every endeavour of the period, in order (`endeavour` is the first) */
    endeavours?: EndeavourSummary[];
    ailments: {
        id: string;
        label: string;
        kind: AilmentKind;
        daysLeft: number;
        expired?: boolean;
        test?: TestOutcome;
        wounds?: number;
    }[];
    event?: {
        roll: number;
        index: number;
        text: LogLine;
        wounds?: number;
        conditions: { key: WfrpConditionKey; levels: number }[];
    };
};

export type PeriodSnapshot = {
    id: string;
    at: string;
    days: number;
    before: {
        hp?: number;
        ailments: Ailment[];
        training?: TrainingCredit;
        /** Career state before Income / Burdens of Power changed it */
        career?: CareerMark;
    };
    after: {
        hp?: number;
        ailmentIds: string[];
        training?: TrainingCredit;
        career?: Pick<CareerMark, 'tier' | 'standingLoss'> & {
            careerId?: string;
        };
    };
    coins?: CoinAmount;
    summary: PeriodSummary;
};

export type DowntimeState = {
    endeavour?: Endeavour;
    /** 5e canon: up to CANON_ENDEAVOURS_MAX endeavours per period; `endeavour` mirrors the first */
    endeavours?: Endeavour[];
    ailments: Ailment[];
    training?: TrainingCredit;
    lastPeriod?: PeriodSnapshot;
};

export const AILMENTS_MAX = 20;

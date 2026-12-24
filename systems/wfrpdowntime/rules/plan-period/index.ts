import { collectOutcomes } from '@/systems/wfrp/rules/downtime/plan-period/endeavours';
import { planHero } from '@/systems/wfrp/rules/downtime/plan-period/plan-hero';
import type {
    Ctx,
    PeriodInput,
    PlannedHero,
} from '@/systems/wfrp/rules/downtime/plan-period/types';
import { editionOf } from '@/systems/wfrp/rules/edition/read';

export type {
    PeriodHero,
    PeriodInput,
    PeriodPresets,
    PlannedHero,
} from '@/systems/wfrp/rules/downtime/plan-period/types';

export function planPeriod(input: PeriodInput): PlannedHero[] {
    const edition = editionOf(input.rules);

    const canon = edition.downtimeModel === 'canon5e';

    const ctx: Ctx = {
        ...collectOutcomes(input, canon),
        input,
        edition,
        canon,
    };

    return input.heroes.map((h) => planHero(h, ctx));
}

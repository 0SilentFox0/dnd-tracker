import { collectOutcomes } from '@/systems/wfrpdowntime/rules/plan-period/endeavours';
import { planHero } from '@/systems/wfrpdowntime/rules/plan-period/plan-hero';
import type {
    Ctx,
    PeriodInput,
    PlannedHero,
} from '@/systems/wfrpdowntime/rules/plan-period/types';
import { editionOf } from '@/systems/wfrp/rules/public';

export type {
    PeriodHero,
    PeriodInput,
    PeriodPresets,
    PlannedHero,
} from '@/systems/wfrpdowntime/rules/plan-period/types';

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

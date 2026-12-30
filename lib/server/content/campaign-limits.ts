import 'server-only';
import { actorSystem } from '@/lib/server/content/kind-active';
import {
    assertValuesWithinLimits,
    changedLimitValues,
    type LimitValue,
} from '@/lib/server/content/system-limits';
import type { Actor } from '@/lib/utils/api/access/actor';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import { limitOf } from '@/lib/utils/rules/systems/limits';
import { anyLimitsDeclared } from '@/lib/utils/rules/systems/lookup';

const withinDefault = ({ kind, value, place }: LimitValue) => {
    const { min, max } = limitOf(undefined, kind, place);

    return value >= min && value <= max;
};

/** As `assertValuesWithinLimits`; the campaign rules are read only when some system could refuse a value */
export async function assertLoadedLimits(
    load: () => Promise<SystemSelection>,
    values: LimitValue[],
    stored: LimitValue[] = []
): Promise<void> {
    const fresh = changedLimitValues(values, stored);

    if (!fresh.length) return;

    if (fresh.every(withinDefault) && !anyLimitsDeclared()) return;

    assertValuesWithinLimits(await load(), fresh);
}

export const assertCampaignLimits = (
    actor: Actor,
    values: LimitValue[],
    stored: LimitValue[] = []
) => assertLoadedLimits(() => actorSystem(actor), values, stored);

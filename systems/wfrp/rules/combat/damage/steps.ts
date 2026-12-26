import type { computeWfrpDamage } from './damage';

import { dynamicTextRef, textRef } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type {
    MitigateResult,
    MitigateStep,
} from '@/lib/utils/rules/systems/types';
import { QUALITY_REGISTRY } from '@/systems/wfrp/rules/equipment/qualities';
import { wardRoll, type WardSource } from '@/systems/wfrp/rules/traits/size';
import type { BattleParticipant } from '@/types/battle';

const totalLabel = textRef('battleWfrp.damage.total');

export const damageStep = (key: string, value: number): MitigateStep => ({
    key,
    value,
    label: dynamicTextRef(
        key in QUALITY_REGISTRY
            ? `wfrpEquipment.qualities.${key}`
            : `battleWfrp.damage.steps.${key}`
    ),
    side: key === 'tb' || key === 'ap' ? 'target' : 'attacker',
});

export const damageResult = (
    amount = 0,
    steps: MitigateStep[] = []
): MitigateResult => ({ amount, steps, totalLabel });

/** The rows of a computed damage: the first one always, the rest when they count, then the floor it was lifted to */
export function damageSteps(
    base: ReturnType<typeof computeWfrpDamage>,
    weaponKey = 'weapon'
): MitigateStep[] {
    const steps = base.steps
        .filter((s) => s.key === 'weapon' || s.value !== 0)
        .map((s) =>
            damageStep(s.key === 'weapon' ? weaponKey : s.key, s.value)
        );

    const raw = base.steps.reduce((sum, s) => sum + s.value, 0);

    if (base.total !== raw) steps.push(damageStep('minimum', base.total - raw));

    return steps;
}

export function wardSaved(
    target: BattleParticipant,
    rng: Rng,
    source: WardSource
): MitigateResult | undefined {
    const ward = wardRoll(target, rng, source);

    if (!ward?.saved) return undefined;

    return damageResult(0, [
        {
            key: 'ward',
            value: 0,
            label: textRef('battleWfrp.damage.steps.ward', {
                roll: ward.roll,
                ward: ward.threshold,
            }),
            side: 'target',
        },
    ]);
}

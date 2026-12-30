import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { MitigateDamageInput } from '@/lib/utils/rules/systems/types/hit';
import type { DamageStep } from '@/types/battle/actions';

/** The base's say over damage that resistances left; 0 stays 0, so an immunity never comes back */
export function mitigateBySystem(input: MitigateDamageInput): {
    amount: number;
    steps: DamageStep[];
} {
    const untouched = { amount: input.amount, steps: [] };

    if (input.amount <= 0) return untouched;

    const result = ruleSystemOf(input.rules).combat.mitigate?.(input);

    if (!result) return untouched;

    let running = input.amount;

    const steps = result.steps.map<DamageStep>((s) => {
        running += s.value;

        return {
            label: s.label,
            side: s.side,
            kind: 'flat',
            value: s.value,
            after: Math.max(0, running),
        };
    });

    return { amount: Math.max(0, Math.floor(result.amount)), steps };
}

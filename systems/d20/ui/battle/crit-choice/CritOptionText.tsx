'use client';

import { useText } from '@/lib/hooks/systems-kit';
import { type CritTrigger, dynamicTextRef } from '@/lib/utils/battle/kit';

export function CritOptionText({
    trigger,
    optionId,
}: {
    trigger: CritTrigger;
    optionId: number;
}) {
    const text = useText();

    const base = `battleTerms.crits.${trigger.source}.${trigger.kind}.${optionId}`;

    return (
        <span>
            <b>{text(dynamicTextRef(`${base}.name`))}</b>
            <span className="block text-[var(--hud-muted)]">
                {text(dynamicTextRef(`${base}.description`))}
            </span>
        </span>
    );
}

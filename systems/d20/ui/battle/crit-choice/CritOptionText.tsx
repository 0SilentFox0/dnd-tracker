'use client';

import { dynamicTextRef } from '@/lib/i18n/text-ref';
import { useText } from '@/lib/i18n/use-text';
import type { CritTrigger } from '@/lib/utils/battle/crit-choice/types';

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

import type { ReadyScaleId } from './ready/ids';

import { textRef } from '@/lib/i18n/translate/text-ref';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { LogLine } from '@/types/text';

export const readyScaleNameRef = (ready: ReadyScaleId) =>
    textRef(`rules.readyScales.${ready}.name`);

/** The name to show; an unnamed ready scale is translated where it is rendered */
export function scaleLabel({
    name,
    ready,
}: {
    name: string;
    ready?: ReadyScaleId;
}): LogLine {
    return name || !ready ? name : readyScaleNameRef(ready);
}

/** Who may read a scale's numbers in the log; an unknown scale is the DM's only */
export const scaleVeil = (rules: Pick<Ruleset, 'scales'>, id: string) =>
    rules.scales?.list.find((s) => s.id === id)?.visibleTo ?? 'dm';

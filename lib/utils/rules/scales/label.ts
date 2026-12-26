import type { ReadyScaleId } from './ready/ids';

import { textRef } from '@/lib/i18n/translate/text-ref';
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

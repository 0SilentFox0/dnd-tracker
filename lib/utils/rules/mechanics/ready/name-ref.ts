import type { ReadyMechanicId } from './ids';

import { textRef } from '@/lib/i18n/translate/text-ref';

export const readyNameRef = (ready: ReadyMechanicId) =>
    textRef(`rules.readyMechanics.${ready}.name`);

import type { Ruleset } from './schema';
import { ALL_SECTIONS } from './section-registry';
import { parseSection } from './sections';

import { isRecord } from '@/lib/utils/common/records/is-record';

const HIDDEN = Object.entries(ALL_SECTIONS)
    .filter(([, section]) => section.playerHidden)
    .map(([name]) => name);

export const stripPlayerHiddenRules = (rules: Ruleset): Ruleset => ({
    ...rules,
    ...Object.fromEntries(
        HIDDEN.map((name) => [
            name,
            parseSection(ALL_SECTIONS[name], undefined),
        ])
    ),
});

/** The same for the stored JSON, which may be partial or unreadable */
export const stripPlayerHiddenStored = <T>(raw: T): T =>
    isRecord(raw)
        ? (Object.fromEntries(
              Object.entries(raw).filter(([name]) => !HIDDEN.includes(name))
          ) as T)
        : raw;

import type { Ruleset } from '@/lib/utils/rules';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';

/** The system's own fields of an attack or cast request */
export type ParseInput = (
    rules: Ruleset,
    kind: 'attackInput' | 'castInput',
    body: object,
    serverRolled: boolean
) => Promise<SystemSlot | undefined>;

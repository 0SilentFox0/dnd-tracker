import type {
    CharacteristicFold,
    CharacteristicReader,
    SheetPart,
} from './characteristics/extension-types';
import type { Characteristics } from './characteristics/keys';
import type { WfrpCombatExtensions } from './combat/extension-types';
import type { WfrpParticipantStats } from './combat/participant';
import type { TableSlot } from './tables/schema';
import type { WfrpPending } from './spell-state';

import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import {
    RULE_SYSTEM_REGISTRY,
    ruleSystemOf,
    SystemNotInstalledError,
} from '@/lib/utils/rules/systems/lookup';

/** What the base opens to its groups; every list runs in composition order. A group opens its own slots by augmenting it */
export interface WfrpExtensions {
    characteristicReaders?: readonly CharacteristicReader[];
    characteristicFolds?: readonly CharacteristicFold[];
    sheetParts?: readonly SheetPart[];
    /** What a group's sheet state leaves on a battle participant */
    participantStats?: readonly ((
        stored: Characteristics
    ) => Partial<WfrpParticipantStats>)[];
    combat?: WfrpCombatExtensions;
    /** Rule tables only this group rolls on; their default texts live in its namespace */
    tableSlots?: readonly TableSlot[];
    /** Parts of the sheet queue this group settles; a part nobody settles waits unseen */
    pendingParts?: readonly (keyof WfrpPending)[];
}

declare module '@/lib/utils/rules/systems/types' {
    interface SystemExtensions {
        wfrp?: WfrpExtensions;
    }
}

export type WfrpRulesRef = { system?: SystemSelection };

/** No rules = the composition with every built-in group: stored data stays readable whatever a campaign switches off */
export function wfrpExt(rules?: WfrpRulesRef): WfrpExtensions {
    const system = rules?.system
        ? ruleSystemOf({ system: rules.system })
        : RULE_SYSTEM_REGISTRY.wfrp;

    if (!system) throw new SystemNotInstalledError('wfrp');

    return system.ext?.wfrp ?? {};
}

export const mergeParts = <A, R extends object>(
    parts: readonly ((input: A) => R)[] | undefined,
    input: A
): R => Object.assign({}, ...(parts ?? []).map((part) => part(input))) as R;

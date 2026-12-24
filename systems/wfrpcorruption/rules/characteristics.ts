import type {
    CharacteristicFold,
    CharacteristicReader,
    SheetPart,
} from '../characteristics/extension-types';
import { modifiersOf } from './modifiers';
import { readCorruption } from './read';
import { corruptionThreshold } from './threshold';
import type { CorruptionState, Mutation, MutationKind } from './types';

import { resolvedAbilitiesOf } from '@/lib/utils/battle/kit';

declare module '@/systems/wfrp/rules/characteristics/parts' {
    interface CharacteristicParts {
        corruption?: CorruptionState;
    }
}

declare module '@/systems/wfrp/rules/characteristics/sheet-block' {
    interface SheetWfrpBlock {
        corruption?: {
            points: number;
            threshold: number;
            mutations: Mutation[];
            soulLost?: MutationKind;
        };
    }
}

export const CORRUPTION_READER: CharacteristicReader = {
    key: 'corruption',
    read: readCorruption,
    access: 'private',
    sheetOnly: true,
    heroOnly: true,
};

export const CORRUPTION_FOLD: CharacteristicFold = {
    modifiers: ({ corruption }) => modifiersOf(corruption),
    woundsLine: 'woundsMutation',
};

export const corruptionSheet: SheetPart = ({
    stored: { corruption },
    current,
    participant,
}) => ({
    corruption: {
        points: corruption?.points ?? 0,
        threshold: corruptionThreshold(
            current,
            participant && resolvedAbilitiesOf(participant)
        ),
        mutations: corruption?.mutations ?? [],
        ...(corruption?.soulLost && { soulLost: corruption.soulLost }),
    },
});

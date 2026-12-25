import type { OwnSlotPool } from '@/components/systems/types';
import type { CharacterSheet } from '@/types/character-sheet';

export const pactPools = ({ pact }: CharacterSheet): OwnSlotPool[] =>
    pact
        ? [{ key: 'pact', ...pact, titleKey: 'pact', leftKey: 'pactSlots' }]
        : [];

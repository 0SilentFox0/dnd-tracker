import type {
    Ailment,
    DowntimeState,
    Endeavour,
} from '@/systems/wfrpdowntime/rules/types';
import type { Purse } from '@/types/characters/inventory';
import type { CharacterResources } from '@/types/characters/state';

export type DowntimeSetBody = {
    endeavour?: Endeavour | null;
    endeavours?: Endeavour[];
    ailments?: (Omit<Ailment, 'id'> & { id?: string })[];
};

export type DowntimePeriodBody = { days: number; characterIds: string[] };

export type DowntimePeriodUndoBody = {
    periodId: string;
    characterIds: string[];
};

export type DowntimeSetResult = { downtime: DowntimeState };

export type DowntimePeriodResult = {
    periodId: string;
    characters: {
        id: string;
        resources: CharacterResources;
        downtime: DowntimeState;
        purse?: Purse;
    }[];
};

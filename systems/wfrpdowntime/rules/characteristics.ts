import type { CharacteristicReader, Characteristics } from '@/systems/wfrp/rules/public';
import { readDowntime } from './read';
import type { DowntimeState } from './types';

declare module '@/systems/wfrp/rules/characteristics/parts' {
    interface CharacteristicParts {
        downtime?: DowntimeState;
    }
}

export const DOWNTIME_READER: CharacteristicReader = {
    key: 'downtime',
    read: readDowntime,
    access: 'private',
    sheetOnly: true,
};

export const downtimeStats = ({ downtime }: Characteristics) => ({
    diseases:
        downtime?.ailments.filter((a) => a.kind === 'disease').length ?? 0,
});

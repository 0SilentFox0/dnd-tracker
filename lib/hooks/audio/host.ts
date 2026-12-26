import type { QueryKey } from '@tanstack/react-query';

import type {
    BattleAudioCommand,
    BattleAudioSnapshot,
    BattleAudioState,
} from '@/types/media/audio';

export interface AudioHost {
    campaignId: string;
    isDM: boolean;
    silent?: boolean;
    readOnly?: boolean;
    // keeps the DM track library subscribed while isDM is off (player view), so leaving it doesn't refetch
    readLibrary?: boolean;
    queryKey: QueryKey;
    seed: BattleAudioState | null | undefined;
    fetch(): Promise<BattleAudioSnapshot>;
    send(cmd: BattleAudioCommand): Promise<BattleAudioSnapshot>;
    onFailure(message: string): void;
}

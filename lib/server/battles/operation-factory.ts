import { BattleStatus } from '@/lib/constants/battle';
import type { RunBattleMutationOptions } from '@/lib/utils/battle/pipeline/run-battle-mutation';

export type BattleOperationParams = {
    id: string;
    battleId: string;
    participantId?: string;
};
export type Definition = Omit<RunBattleMutationOptions<unknown>, 'params'>;
export type Loader = (params: BattleOperationParams) => Promise<Definition>;
export type Loaded<T> = Pick<RunBattleMutationOptions<T>, 'schema' | 'mutate'>;
type Settings<T> = Omit<
    RunBattleMutationOptions<T>,
    'params' | 'schema' | 'mutate'
>;

export function operation<T>({
    load,
    ...settings
}: Settings<T> & {
    load: (params: BattleOperationParams) => Promise<Loaded<T>>;
}): Loader {
    return async (params) =>
        ({
            requireStatus: BattleStatus.ACTIVE,
            ...settings,
            ...(await load(params)),
        }) as Definition;
}

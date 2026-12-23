import { BattleStatus } from '@/lib/constants/battle';
import type { RunBattleMutationOptions } from '@/lib/utils/battle/pipeline/run-battle-mutation';

export type BattleOperationParams = {
    id: string;
    battleId: string;
    participantId?: string;
};
export type Definition = Omit<RunBattleMutationOptions<unknown>, 'params'>;
/** The scope is readable without loading the mutation: a request is admitted before anything else. */
export type Loader = ((params: BattleOperationParams) => Promise<Definition>) &
    Pick<Definition, 'rateLimitScope'>;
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
    return Object.assign(
        async (params: BattleOperationParams) =>
            ({
                requireStatus: BattleStatus.ACTIVE,
                ...settings,
                ...(await load(params)),
            }) as Definition,
        { rateLimitScope: settings.rateLimitScope }
    );
}

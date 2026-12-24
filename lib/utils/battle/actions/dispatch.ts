import type {
    MovementInput,
    MovementResult,
    RunCoreActionInput,
    RunCoreActionResult,
} from './types';

import { actionsOf } from '@/lib/utils/battle/actions/access';
import { resolveServerAttack } from '@/lib/utils/battle/attack/server-attack';

type WithoutStrike<T> = Omit<T, 'strike'>;

export const runCoreAction = (
    input: WithoutStrike<RunCoreActionInput>
): RunCoreActionResult =>
    actionsOf(input.rules).run({
        ...input,
        strike: resolveServerAttack,
    });

export const moveWithReactions = (
    input: WithoutStrike<MovementInput>
): MovementResult =>
    actionsOf(input.rules).move({
        ...input,
        strike: resolveServerAttack,
    });

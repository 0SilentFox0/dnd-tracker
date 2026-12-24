import type {
    RunCoreActionInput,
    RunCoreActionResult,
} from '@/lib/utils/battle/kit';
import type { CoreActionKey } from '@/systems/d20/rules/actions/keys';
import type { CoreActionBody } from '@/systems/d20/rules/actions/schema';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export interface ActionContext {
    actor: BattleParticipant;
    spent: BattleParticipant;
    participants: BattleParticipant[];
    map: RunCoreActionInput['map'];
    round: number;
    rules: RunCoreActionInput['rules'];
    rng: () => number;
    name: string;
    actionName: LogLine;
    done: (
        icon: string,
        next: BattleParticipant,
        tail?: LogLine
    ) => RunCoreActionResult;
}

type BodyOf<K extends CoreActionKey> = CoreActionBody extends infer B
    ? B extends { action: infer A }
        ? [K] extends [A]
            ? B
            : never
        : never
    : never;

export type Handler<K extends CoreActionKey> = (
    ctx: ActionContext,
    body: BodyOf<K>
) => RunCoreActionResult;

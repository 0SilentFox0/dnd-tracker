import { describe, expect, it } from 'vitest';

import { BattleStatus } from '@/lib/constants/battle';
import { withoutSceneStateOnEnd } from '@/lib/utils/battle/pipeline/post-mutation';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { BattleSceneState } from '@/lib/utils/battle/store';

const slot = { key: 'k', data: { a: true } };

const scene = (over: Partial<BattleSceneState> = {}) =>
    ({
        status: BattleStatus.ACTIVE,
        sceneState: slot,
        ...over,
    }) as BattleSceneState;

const result = (patch?: MutationResult['scene']): MutationResult => ({
    participants: [],
    pending: [],
    events: [],
    ...(patch && { scene: patch }),
});

const ended = { status: BattleStatus.COMPLETED };

describe('withoutSceneStateOnEnd', () => {
    it('erases the state a battle held, or was just given, when it ends', () => {
        expect(withoutSceneStateOnEnd(scene(), result(ended)).scene).toEqual({
            ...ended,
            sceneState: null,
        });
        expect(
            withoutSceneStateOnEnd(
                scene({ sceneState: undefined }),
                result({ ...ended, sceneState: slot })
            ).scene
        ).toEqual({ ...ended, sceneState: null });
    });

    it('leaves a battle that goes on, one already over and one without a state', () => {
        const running = result({ round: 2 });

        const over = result(ended);

        expect(withoutSceneStateOnEnd(scene(), running)).toBe(running);
        expect(withoutSceneStateOnEnd(scene(ended), over)).toBe(over);
        expect(
            withoutSceneStateOnEnd(scene({ sceneState: undefined }), over)
        ).toBe(over);
    });

    it('closes a choice left open, like a manual completion', () => {
        const pendingChoice = {} as BattleSceneState['pendingChoice'];

        const out = withoutSceneStateOnEnd(
            scene({ sceneState: undefined, pendingChoice }),
            result(ended)
        );

        expect(out.scene).toEqual({ ...ended, pendingChoice: null });
    });
});

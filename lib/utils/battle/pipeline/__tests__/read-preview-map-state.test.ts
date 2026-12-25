import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { BattleStatus } from '@/lib/constants/battle';
import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import * as postMutation from '@/lib/utils/battle/pipeline/post-mutation';
import { readScenePreview } from '@/lib/utils/battle/pipeline/run-battle-mutation/preview';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

vi.mock('@/lib/utils/battle/pipeline/post-mutation', async (actual) => ({
    ...(await actual<typeof postMutation>()),
    withPlacement: vi.fn(
        (_map: unknown, _scene: unknown, result: unknown) => result
    ),
}));
vi.mock('@/lib/utils/battle/pipeline/battle-response', () => ({
    toBattleResponse: () => ({}),
}));

describe('readScenePreview', () => {
    it('places on the map with the stored door states', async () => {
        const mapState = { doors: { d1: true } };

        const loaded = {
            isDM: true,
            scene: { id: 's', status: BattleStatus.PREPARED, round: 1 },
            participants: [placed('a', { at: { x: 1, y: 1 } })],
            pending: [],
            meta: { map: null, mapState, rules: DEFAULT_RULES, plan: null },
        } as unknown as LoadedBattle;

        await readScenePreview('u', loaded, {}, {
            loadRecentEvents: vi.fn(),
        });

        expect(vi.mocked(postMutation.withPlacement).mock.calls[0][5]).toBe(
            mapState
        );
    });
});

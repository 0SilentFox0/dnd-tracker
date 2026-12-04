import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { BattleStatus } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { withPlacement } from '@/lib/utils/battle/pipeline/post-mutation';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const rules = {
    ...DEFAULT_RULES,
    concentration: { enabled: true, dcCap: null },
};

const tag = { casterId: 'hero', castId: 'hero:eye@1#0' };

const sensorMap: BattleMapConfig = {
    cols: 10,
    rows: 10,
    background: null,
    opacity: 1,
    sensors: {
        [`${tag.castId}#sensor0`]: {
            casterId: 'hero',
            spellId: 'eye',
            spellName: 'Eye',
            kind: 'sight',
            anchor: { cell: { x: 4, y: 4 } },
            radius: 4,
            untilRound: 9,
            concentrationOf: tag,
        },
    },
};

const concentrating = (): BattleParticipant => {
    const hero = makeParticipant({ id: 'hero' });

    return {
        ...hero,
        battleData: {
            ...hero.battleData,
            activeEffects: [
                makeEffect('concentration', {
                    concentration: {
                        castId: tag.castId,
                        spellName: 'Eye',
                        tracksEffects: true,
                    },
                }),
            ],
        },
    };
};

const place = (
    before: BattleMapConfig | null,
    participants: BattleParticipant[],
    map?: BattleMapConfig
) => {
    const result: MutationResult = {
        participants,
        pending: [],
        events: [],
        ...(map && { scene: { map } }),
    };

    return withPlacement(
        before,
        { status: BattleStatus.ACTIVE, round: 1, participants },
        result,
        false,
        rules
    );
};

describe('sensor lifecycle in withPlacement', () => {
    it('keeps concentration right after the cast placed the sensor', () => {
        const hero = concentrating();

        const out = place({ ...sensorMap, sensors: undefined }, [hero], sensorMap);

        expect(
            out.participants[0].battleData.activeEffects.some(
                (e) => e.concentration?.castId === tag.castId
            )
        ).toBe(true);
        expect(out.scene?.map?.sensors).toBeDefined();
    });

    it('removes the sensor once concentration is gone', () => {
        const hero = makeParticipant({ id: 'hero' });

        const out = place(sensorMap, [hero]);

        expect(out.scene?.map).toBeDefined();
        expect(out.scene?.map?.sensors).toBeUndefined();
    });

    it('does not touch a map without sensors', () => {
        const out = place(null, [makeParticipant({ id: 'hero' })]);

        expect(out.scene).toBeUndefined();
    });
});

import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { partySightOf } from '@/lib/utils/battle/fog/party-sight';
import { fogContextOf } from '@/lib/utils/battle/pipeline/fog-filter';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const darkvision = resolved({
    trigger: { event: 'passive' },
    effects: [
        {
            kind: 'flag',
            flag: 'sense',
            sense: 'darkvision',
            range: 60,
        } as never,
    ],
});

const hero = placed('h', {
    side: ParticipantSide.ALLY,
    at: { x: 0, y: 0 },
    abilities: [darkvision],
});

// 55 ft away on 5 ft cells, 66 ft on the 6 ft cells of WFRP
const monster = placed('e', {
    side: ParticipantSide.ENEMY,
    at: { x: 11, y: 0 },
});

const foe = {
    ...monster,
    basicInfo: { ...monster.basicInfo, controlledBy: CONTROLLED_BY_DM },
};

const hiddenUnder = (rules: typeof DEFAULT_RULES | typeof WFRP_RULES) =>
    partySightOf(
        fogContextOf({
            map: testMap(30, 3, { ambientLight: 'darkness' }),
            mapState: null,
            dmUserIds: null,
            rules,
        }),
        [hero, foe]
    ).hiddenIds.has('e');

describe('what players are sent is measured by the cell of the rules', () => {
    it('darkvision reaches as many feet, not as many cells', () => {
        expect(hiddenUnder(DEFAULT_RULES)).toBe(false);
        expect(hiddenUnder(WFRP_RULES)).toBe(true);
    });
});

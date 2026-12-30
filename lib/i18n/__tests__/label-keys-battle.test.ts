import { describe } from 'vitest';

import { expectLabelKeys } from '../test/label-keys';

import { CombatStatus } from '@/lib/constants/battle';
import { WEATHER_KINDS } from '@/lib/constants/battle/weather';
import { actionsOf } from '@/lib/utils/battle/actions/access';
import { HEALTH_LABEL } from '@/lib/utils/battle/view';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

describe('battle has translations', () => {
    expectLabelKeys('battle', 'view.health', Object.keys(HEALTH_LABEL));
    expectLabelKeys('battle', 'view.heroStatus', Object.values(CombatStatus));
    expectLabelKeys(
        'battle',
        'coreActions.descriptions',
        Object.keys(actionsOf(DEFAULT_RULES).catalog)
    );
    expectLabelKeys('battle', 'coreActions.shove', ['prone', 'push']);
    expectLabelKeys('battle', 'map.terrain.brushes', [
        'wall',
        'barrier',
        'hazard',
        'erase',
    ]);
    expectLabelKeys('battle', 'result.title', ['hit', 'crit', 'miss']);
    expectLabelKeys('battle', 'resultScreen.outcome', [
        'victory',
        'defeat',
        'unknown',
    ]);
    expectLabelKeys('battle', 'resultScreen.stats', [
        'damageDealt',
        'healingDone',
        'kills',
        'damageTaken',
    ]);
    expectLabelKeys('battle', 'critChoice.kinds', ['success', 'fail']);
    expectLabelKeys(
        'gameTerms',
        'damageTypes',
        moduleVocab('damageTypes').map((o) => o.id)
    );
    expectLabelKeys('battleCommon', 'weather', [...WEATHER_KINDS, 'clear']);
    expectLabelKeys('spells', 'fx.badges', [
        'thorns',
        'rust',
        'raincloud',
        'might',
        'siphon',
        'stoneskin',
    ]);
    expectLabelKeys('spells', 'fx.previewUnits', [
        'caster',
        'ally',
        'fallen',
        'e1',
        'e2',
    ]);
});

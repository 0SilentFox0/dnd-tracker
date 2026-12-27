import { describe, expect, it } from 'vitest';

import { readSource, sources } from './helpers/source-files';

const RAW =
    /\b(?:hasUsed(?:Action|BonusAction|Reaction)|pendingExtraActions)\b/;

/** Everybody else asks `economyOf(rules)`; the list only shrinks */
const ALLOWED: Record<string, string> = {
    'lib/server/battles/participant/from-character/resources.ts':
        'new participant',
    'lib/utils/battle/participant/sources/from-unit.ts': 'new participant',
    'lib/utils/battle/summon/phantom-summon.ts': 'new participant',
    'lib/server/battles/store/load-battle.ts': 'storage shape',
    'lib/server/battles/store/update-participants-sql.ts': 'storage shape',
    'lib/utils/battle/store/participant-patch.ts': 'storage shape',
    'lib/utils/battle/store/split-participant.ts': 'storage shape',
    'lib/utils/battle/store/types.ts': 'storage shape',
    'lib/utils/battle/view/redaction/player-fields.ts':
        'field visibility table',
    'lib/test/courage.ts': 'a stored participant of an old battle',
};

const found = ['app', 'components', 'lib', 'systems']
    .flatMap(sources)
    .filter(
        (file) =>
            !file.startsWith('lib/utils/battle/economy/') &&
            RAW.test(readSource(file))
    );

describe('action state is read and written only by the economy', () => {
    it('has no reader outside the list', () => {
        expect(found.filter((file) => !(file in ALLOWED))).toEqual([]);
    });

    it('keeps no stale entry', () => {
        expect(
            Object.keys(ALLOWED).filter((file) => !found.includes(file))
        ).toEqual([]);
    });
});

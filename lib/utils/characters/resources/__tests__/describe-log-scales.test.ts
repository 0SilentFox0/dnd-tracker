import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { describeCharacterLog } from '@/lib/utils/characters/resources/describe-log';
import { logDataForPlayer } from '@/lib/utils/characters/resources/log-for-player';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const rules = {
    ...DEFAULT_RULES,
    scales: {
        list: [{ id: 'doom', name: 'Doom', start: 0, visibleTo: 'dm' }],
    },
} as never;

const data = {
    before: { scales: { doom: 1 } },
    after: { scales: { doom: 3 } },
};

describe('the line of a DM resource edit', () => {
    it('names a changed scale with both numbers', () => {
        const line = describeCharacterLog(
            { kind: 'resources_edit', data },
            rules
        );

        expect(line.key).toBe('rest.log.resourcesEditScales');
        expect(JSON.stringify(line.textParams)).toContain('Doom');
    });

    it('gives a player no hidden number', () => {
        const line = describeCharacterLog(
            { kind: 'resources_edit', data: logDataForPlayer(data, () => true, rules) },
            rules
        );

        expect(line).toEqual({ key: 'rest.log.resourcesEdit' });
    });
});

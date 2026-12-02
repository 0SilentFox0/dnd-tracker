import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { participantSize } from '@/lib/utils/battle/participant/size';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { withStats } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const rules = RulesetSchema.parse(WFRP_RULES);

const sized = (size?: 'small' | 'large' | 'enormous' | 'monstrous') =>
    withStats(makeParticipant({ id: 'p' }), { ...(size && { size }) });

describe('wfrp target size seam', () => {
    it('maps canon sizes onto the 5e scale', () => {
        expect(participantSize(sized('enormous'), rules)).toBe('huge');
        expect(participantSize(sized('monstrous'), rules)).toBe('gargantuan');
        expect(participantSize(sized('large'), rules)).toBe('large');
        expect(participantSize(sized('small'), rules)).toBe('small');
    });

    it('reads an unsized participant as average, i.e. medium', () => {
        expect(participantSize(sized(), rules)).toBe('medium');
    });
});

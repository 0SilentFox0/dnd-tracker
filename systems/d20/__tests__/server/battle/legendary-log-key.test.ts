import { describe, expect, it } from 'vitest';

import en from '@/messages/en/lairLog.json';
import { legendaryLogKey } from '@/systems/d20/server/battle/legendary/perform';

describe('legendaryLogKey', () => {
    it('keeps the plain legendary keys without a scene kind', () => {
        expect(legendaryLogKey('use', null)).toBe('battleD20.legendary.log.use');
        expect(legendaryLogKey('run', null)).toBe('battleD20.legendary.log.run');
    });

    it('writes current module keys for a scene kind', () => {
        expect(legendaryLogKey('use', 'lair')).toBe('lairLog.use');
        expect(legendaryLogKey('run', 'lair')).toBe('lairLog.run');
        expect(en).toHaveProperty('use');
        expect(en).toHaveProperty('run');
    });
});

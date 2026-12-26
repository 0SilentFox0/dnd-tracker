import { describe, expect, it } from 'vitest';

import { mulberry32 } from '@/lib/utils/common/rng';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { caster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { wfrpChannel } from '@/systems/wfrpmagic/rules/channel/channel';
import { CHANNEL_MAX_SL } from '@/systems/wfrpmagic/rules/constants';
import { magicState } from '@/systems/wfrpmagic/rules/state';

const channel = (p: ReturnType<typeof caster>, presetRoll: number) =>
    wfrpChannel(p, { rules: WFRP_RULES, rng: mulberry32(1), presetRoll });

describe('wfrpChannel', () => {
    const p = caster({ skillAdvances: {} });

    it('banks SL and accumulates over repeated successes', () => {
        const once = channel(p, 20);

        expect(magicState(once.participant).channelledSl).toBe(2);

        expect(
            magicState(channel(once.participant, 20).participant).channelledSl
        ).toBe(4);
    });

    it('caps at CHANNEL_MAX_SL', () => {
        expect(
            magicState(
                channel(
                    caster({
                        skillAdvances: {},
                        channelledSl: CHANNEL_MAX_SL - 1,
                    }),
                    20
                ).participant
            ).channelledSl
        ).toBe(CHANNEL_MAX_SL);
    });

    it('a failure leaves the bank unchanged', () => {
        const r = channel(caster({ skillAdvances: {}, channelledSl: 3 }), 70);

        expect(magicState(r.participant).channelledSl).toBe(3);
        expect(r.lines[0]).toMatchObject({
            message: 'wfrpMagic.log.channelFail',
        });
    });

    it('only a 100 miscasts', () => {
        expect(channel(p, 100).miscast).toBe('minor');
        expect(channel(p, 99).miscast).toBeNull();
    });
});

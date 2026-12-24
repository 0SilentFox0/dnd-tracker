import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { mulberry32 } from '@/lib/utils/common/rng';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { CastTestCtx } from '@/lib/utils/rules/systems/types';
import { assertWfrpAction } from '@/systems/wfrp/rules/combat/assert-action';
import { hasMomentum } from '@/systems/wfrp/rules/combat/momentum';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { caster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { wfrpCastTest } from '@/systems/wfrpmagic/rules/cast-test';
import { magicState, withMagicState } from '@/systems/wfrpmagic/rules/state';
import { channelMutation } from '@/systems/wfrpmagic/server/channel-mutation';
import type { BattleParticipant } from '@/types/battle';

const rules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const withTalent = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        resolvedAbilities: [
            trait([{ kind: 'wfrpTalent', talent: 'warWizard' }], {
                key: 'tal',
            }),
        ],
    },
});

describe('battle-weaver (warWizard)', () => {
    const wizard = () =>
        withTalent(
            withWfrpState(
                {
                    ...caster(),
                    actionFlags: {
                        ...caster().actionFlags,
                        hasUsedAction: true,
                    },
                },
                { momentum: true }
            )
        );

    it('waives the Action of a CN 5 cast, not of a CN 6 one', () => {
        expect(
            assertWfrpAction({ kind: 'cast', actor: wizard(), cn: 5 })
        ).toEqual({ waivesAction: true });
        expect(
            assertWfrpAction({ kind: 'cast', actor: wizard(), cn: 6 })
        ).toBeUndefined();
    });

    it('needs Momentum and a spent Action', () => {
        const noMomentum = withWfrpState(wizard(), { momentum: undefined });

        expect(
            assertWfrpAction({ kind: 'cast', actor: noMomentum, cn: 3 })
        ).toBeUndefined();
        expect(
            assertWfrpAction({
                kind: 'cast',
                actor: {
                    ...wizard(),
                    actionFlags: {
                        ...wizard().actionFlags,
                        hasUsedAction: false,
                    },
                },
                cn: 3,
            })
        ).toBeUndefined();
    });

    it('the cast costs the Momentum and closes magic for the turn', () => {
        const spell = {
            id: 's',
            name: 'Bolt',
            level: 1,
            groupId: null,
            definition: {},
        } as unknown as CastTestCtx['spell'];

        const r = wfrpCastTest({
            caster: wizard(),
            spell,
            magic: { cn: 4, kind: 'arcane', overcast: 'dice', missile: true },
            rules,
            rng: mulberry32(1),
            presetRoll: 20,
        });

        const after = r.casterUpdate?.(wizard());

        expect(after && hasMomentum(after)).toBe(false);
        expect(after && magicState(after).noMagicThisTurn).toBe(true);
    });

    it('after that cast neither casting nor channelling is allowed', () => {
        const spent = withMagicState(wizard(), { noMagicThisTurn: true });

        expect(() =>
            assertWfrpAction({ kind: 'cast', actor: spent, cn: 2 })
        ).toThrow();

        const base = context({
            participants: [
                { ...spent, basicInfo: { ...spent.basicInfo, id: 'hero' } },
            ],
            rng: () => 0.5,
            isDM: true,
        });

        const c = { ...base, meta: { ...base.meta, rules } };

        expect(() =>
            channelMutation(c, { participantId: 'hero', serverRoll: true })
        ).toThrow();
    });

    it('a normal cast with the Action free is untouched', () => {
        const fresh = withTalent(
            withWfrpState(caster(), { momentum: true })
        );

        expect(
            assertWfrpAction({ kind: 'cast', actor: fresh, cn: 3 })
        ).toBeUndefined();
    });
});

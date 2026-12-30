import { castLoaders } from './cast-loaders';
import type { SpellLoaders } from './cast-types';
import { createSpellMutation } from './spell-mutation';

import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { parseSystemInput } from '@/lib/server/battles/system-input';

export const serverSpellMutation = (
    loaders?: SpellLoaders,
    options?: Parameters<typeof createSpellMutation>[1]
) =>
    createSpellMutation(
        (ctx, data) => ({
            parseInput: parseSystemInput,
            zoneKey: opaqueZoneKey,
            ...(loaders ?? castLoaders(ctx, data)),
        }),
        options
    );

export const spellMutation = serverSpellMutation();

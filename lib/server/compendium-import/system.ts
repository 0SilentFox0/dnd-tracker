import type { CompendiumServer } from './types';

import { systemServerOf } from '@/lib/server/systems/registry';
import { CompendiumError } from '@/lib/utils/compendium-import/parse';
import type { Ruleset } from '@/lib/utils/rules/schema';

export async function compendiumServerOf(
    rules: Pick<Ruleset, 'system'>
): Promise<CompendiumServer> {
    const server = await systemServerOf(rules).compendium?.();

    if (!server) throw new CompendiumError('COMPENDIUM_UNSUPPORTED');

    return server;
}

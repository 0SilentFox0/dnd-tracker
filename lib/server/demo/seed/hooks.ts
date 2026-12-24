import { DEMO_RULES } from '@/lib/server/demo/pack';
import { systemServerOf } from '@/lib/server/systems/registry';

export const demoSeedHooks = () => systemServerOf(DEMO_RULES).demoSeeds ?? [];

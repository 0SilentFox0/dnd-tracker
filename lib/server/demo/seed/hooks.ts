import { DEMO_RULES } from '@/data/example-demo-content';
import { systemServerOf } from '@/lib/server/systems/registry';

export const demoSeedHooks = () =>
    systemServerOf(DEMO_RULES).demoSeeds ?? [];

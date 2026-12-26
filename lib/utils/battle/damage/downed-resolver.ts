import type { resolveDowned } from '@/lib/utils/abilities/engine/core/run-abilities';

let installed: typeof resolveDowned | undefined;

/** The engine hands itself in: a static import back to it from the damage code would be a cycle */
export function installDownedResolver(resolver: typeof resolveDowned): void {
    installed = resolver;
}

export const resolveGuardianDowned: typeof resolveDowned = (...args) => {
    if (!installed) throw new Error('the ability engine is not loaded');

    return installed(...args);
};

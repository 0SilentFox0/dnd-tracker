import '@/lib/utils/rules/systems/registry';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { FALLBACK_SYSTEM_KEY } from '@/lib/utils/rules/systems/catalog';
import { validateComposition } from '@/lib/utils/rules/systems/composition/compose';
import { SYSTEM_META } from '@/lib/utils/rules/systems/meta';
import type { RuleSystemParticipant } from '@/lib/utils/rules/systems/types';

/** The fallback preset plus every addon it accepts: the union of the participant hooks a campaign of that base may carry */
const participantHooks = (): RuleSystemParticipant => {
    const modules = SYSTEM_META.filter(
        (m) =>
            m.kind === 'addon' &&
            validateComposition({
                key: FALLBACK_SYSTEM_KEY,
                modules: [m.module],
            }).length === 0
    ).map((m) => m.module);

    return (
        ruleSystemOf(
            defaultRulesFor({ key: FALLBACK_SYSTEM_KEY, modules })
        ).participant ?? {}
    );
};

export const upgradeHooks = () => participantHooks().upgradeState ?? [];

export const legacyShapes = () => participantHooks().legacyShapes ?? [];

import type { RuleSystemTestedMagic } from '@/lib/utils/rules/systems/types';

export const testedResolutionOk = (
    tested: RuleSystemTestedMagic | undefined,
    kind: string
): boolean =>
    kind === 'auto' || (kind === 'systemTest' && !!tested?.resistTest);

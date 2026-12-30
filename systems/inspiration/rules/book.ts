import type { SectionBook } from '@/lib/utils/systems-kit/rules';

export const inspirationLine = (
    t: Parameters<SectionBook>[0],
    on: unknown
): string | undefined =>
    on === true ? t('ruleBookInspiration.line') : undefined;

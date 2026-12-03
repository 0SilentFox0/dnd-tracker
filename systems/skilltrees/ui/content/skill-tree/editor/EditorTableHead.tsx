import { useTranslations } from 'next-intl';

import { EDITOR_COLUMNS as COLUMNS } from './EditorBranchRow';

import { BRANCH_LEVELS } from '@/lib/utils/skills/progression';

export function EditorTableHead() {
    const t = useTranslations('skillTree');

    const tier = (level: (typeof BRANCH_LEVELS)[number]) => t(`tiers.${level}`);

    const columnTitle = (c: (typeof COLUMNS)[number]) =>
        t(`editor.columns.${c.circle}`, { n: c.index + 1 });

    return (
        <thead>
            <tr>
                <th>{t('editor.branch')}</th>
                {BRANCH_LEVELS.map((l) => (
                    <th key={l}>{tier(l)}</th>
                ))}
                {COLUMNS.map((c) => (
                    <th key={columnTitle(c)}>{columnTitle(c)}</th>
                ))}
            </tr>
        </thead>
    );
}

import { useTranslations } from 'next-intl';

import { columnTitle, EDITOR_COLUMNS, tier } from './columns';

import { BRANCH_LEVELS } from '@/systems/skilltrees/rules/tree';

export function EditorTableHead() {
    const t = useTranslations('skillTree');

    return (
        <thead>
            <tr>
                <th>{t('editor.branch')}</th>
                {BRANCH_LEVELS.map((l) => (
                    <th key={l}>{tier(t, l)}</th>
                ))}
                {EDITOR_COLUMNS.map((c) => (
                    <th key={columnTitle(t, c)}>{columnTitle(t, c)}</th>
                ))}
            </tr>
        </thead>
    );
}

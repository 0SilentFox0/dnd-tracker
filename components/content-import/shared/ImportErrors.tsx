import { useTranslations } from 'next-intl';

import { IMPORT_LIMITS } from '@/lib/utils/content/import/kinds';
import type { ImportReport } from '@/types/content/import';

export function ImportErrors({ report }: { report: ImportReport }) {
    const t = useTranslations('contentImport.preview');

    const failed = report.results.filter((r) => r.status === 'error');

    if (!failed.length) return null;

    return (
        <ul
            aria-label={t('errors')}
            className="max-h-[35vh] overflow-auto text-xs text-hud-danger"
        >
            {failed.slice(0, IMPORT_LIMITS.previewRows).map((r) => (
                <li key={r.row}>
                    {`${r.row}. ${r.name ?? '—'}: ${r.issues.map((i) => i.message).join('; ')}`}
                </li>
            ))}
        </ul>
    );
}

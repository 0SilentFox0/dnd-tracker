'use client';

import { useTranslations } from 'next-intl';

import type { PackExport } from '@/lib/utils/rules/share/wire';

/** The entries the file left behind, each with the reason */
export function SkippedList({ skipped }: { skipped: PackExport['skipped'] }) {
    const t = useTranslations('rulesShare');

    return skipped.map(({ name, problem }) => (
        <p key={name} className="text-sm text-hud-muted">
            {t('export.skipped', {
                name,
                reason: t(`problems.${problem.code}`, {
                    names: 'names' in problem ? problem.names.join(', ') : '',
                }),
            })}
        </p>
    ));
}

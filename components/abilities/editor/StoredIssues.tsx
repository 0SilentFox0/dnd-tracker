'use client';

import { useTranslations } from 'next-intl';

import { useText } from '@/lib/i18n/react/use-text';
import type { ConversionIssue } from '@/lib/utils/abilities/schema';

export function StoredIssues({ issues }: { issues: ConversionIssue[] }) {
    const t = useTranslations('abilities.editor');

    const text = useText();

    if (!issues.length) return null;

    return (
        <div className="mb-2 rounded-lg border border-[#c9a04a]/50 bg-[#c9a04a]/10 p-2 text-xs text-hud-ink">
            <p className="font-medium">{t('storedInvalid')}</p>
            <ul className="list-disc pl-4">
                {issues.map((i, idx) => (
                    <li key={idx}>{text(i.message)}</li>
                ))}
            </ul>
        </div>
    );
}

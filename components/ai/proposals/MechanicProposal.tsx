'use client';

import { useTranslations } from 'next-intl';

import type { MechanicDraftView } from '@/types/assistant';

export function MechanicProposal({ view }: { view: MechanicDraftView }) {
    const t = useTranslations('ai');

    return (
        <div className="min-w-0 space-y-3 rounded-sm border p-2 break-words">
            <p className="text-xs text-muted-foreground">
                {t('proposal.mechanic')}
            </p>
            {view.sections.map((section, i) => (
                <div className="min-w-0 space-y-1" key={i}>
                    <h4 className="font-medium">{section.title}</h4>
                    <ul className="list-disc pl-5">
                        {section.lines.map((line, j) => (
                            <li key={j}>{line}</li>
                        ))}
                    </ul>
                    {section.note && (
                        <p className="text-xs text-muted-foreground">
                            {section.note}
                        </p>
                    )}
                </div>
            ))}
            {view.odds.length > 0 && (
                <ul className="text-xs text-muted-foreground">
                    {view.odds.map((line, i) => (
                        <li key={i}>{line}</li>
                    ))}
                </ul>
            )}
        </div>
    );
}

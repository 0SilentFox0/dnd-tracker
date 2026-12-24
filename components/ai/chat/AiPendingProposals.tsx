'use client';

import { useTranslations } from 'next-intl';

import type { RenderProposal } from './AiThreadChat';

export function AiPendingProposals({
    pending,
    render,
}: {
    pending: { id: string }[];
    render: RenderProposal;
}) {
    const t = useTranslations('ai');

    return (
        <section
            className="max-h-[40%] space-y-2 overflow-y-auto"
            aria-label={t('panel.proposals')}
        >
            <h3 className="text-sm font-medium">{t('panel.proposals')}</h3>
            {pending.map((p) => (
                <div key={p.id}>{render(p.id, {})}</div>
            ))}
        </section>
    );
}

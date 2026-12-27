'use client';

import { createContext, type ReactNode, useContext } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';

import { ShareMenu } from './ShareMenu';

import { Button } from '@/components/ui/button';

interface Offered {
    exchange: boolean;
    describe: boolean;
}

const OfferedContext = createContext<Offered>({
    exchange: false,
    describe: false,
});

export function RulesActionsProvider({
    value,
    children,
}: {
    value: Offered;
    children: ReactNode;
}) {
    return (
        <OfferedContext.Provider value={value}>
            {children}
        </OfferedContext.Provider>
    );
}

export function MechanicActions({
    campaignId,
    unsaved,
}: {
    campaignId: string;
    unsaved: boolean;
}) {
    const t = useTranslations('rulesShare');

    const { exchange, describe } = useContext(OfferedContext);

    if (!exchange && !describe) return null;

    return (
        <div className="flex flex-wrap justify-end gap-2">
            {describe && (
                <Button asChild variant="outline">
                    <Link
                        href={`/campaigns/${campaignId}/dm/assistant?ask=mechanic`}
                    >
                        <Sparkles aria-hidden />
                        {t('describe')}
                    </Link>
                </Button>
            )}
            {exchange && (
                <ShareMenu campaignId={campaignId} unsaved={unsaved} />
            )}
        </div>
    );
}

import type { ReactNode } from 'react';

import { EmptyState } from './EmptyState';

import { BrokenD20 } from '@/components/common/illustrations/BrokenD20';
import { Button } from '@/components/ui/button';

export interface CrashTexts {
    title: string;
    retry: string;
}

/** Body of every error page. No context and no next-intl: the global error page renders it outside all providers */
export function CrashState({
    texts,
    digest,
    onRetry,
    children,
}: {
    texts: CrashTexts;
    digest?: string;
    onRetry: () => void;
    children: ReactNode;
}) {
    return (
        <div role="alert" data-slot="crash-state">
            <EmptyState
                illustration={<BrokenD20 />}
                title={texts.title}
                description={digest ? `#${digest}` : undefined}
                action={
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Button onClick={onRetry}>{texts.retry}</Button>
                        {children}
                    </div>
                }
            />
        </div>
    );
}

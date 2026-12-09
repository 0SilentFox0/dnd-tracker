'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

interface DraftTabPaneProps {
    busy: boolean;
    onSkip: () => void;
    onNext: (() => void) | null;
    children: ReactNode;
}

export function DraftTabPane({
    busy,
    onSkip,
    onNext,
    children,
}: DraftTabPaneProps) {
    const t = useTranslations('characters.draft');

    return (
        <div className="relative">
            {busy && (
                <div
                    aria-hidden
                    className="absolute inset-0 z-20 cursor-pointer"
                    onClick={onSkip}
                />
            )}

            <fieldset disabled={busy} className="min-w-0 border-0 p-0">
                {children}
            </fieldset>

            {onNext && (
                <div className="mt-4 flex justify-end">
                    <Button type="button" variant="outline" onClick={onNext}>
                        {t('next')}
                    </Button>
                </div>
            )}
        </div>
    );
}

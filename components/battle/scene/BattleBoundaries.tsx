'use client';

import { memo, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { InNoticeStack } from './layout/MapStrip';

import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { Button } from '@/components/ui/button';
import {
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneIntents,
} from '@/lib/hooks/battle';

function MapFailed({
    onRetry,
    onShowList,
}: {
    onRetry: () => void;
    onShowList: () => void;
}) {
    const t = useTranslations('battle.scene');

    const tc = useTranslations('common.states');

    const { intents } = useBattleSceneIntents();

    const showList = () => {
        // aiming keeps the map view open
        intents.setMapAim(null);
        intents.setMapPick(null);
        onShowList();
    };

    return (
        <div
            role="alert"
            data-map-failed
            className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center text-hud-ink"
        >
            <p>{t('mapFailed')}</p>
            <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={showList}>{t('showList')}</Button>
                <Button variant="outline" onClick={onRetry}>
                    {tc('retry')}
                </Button>
            </div>
        </div>
    );
}

export function MapBoundary({
    onShowList,
    children,
}: {
    onShowList: () => void;
    children: ReactNode;
}) {
    const { battle } = useBattleSceneData();

    return (
        <ErrorBoundary
            resetKey={`${battle.version}`}
            fallback={(retry) => (
                <MapFailed onRetry={retry} onShowList={onShowList} />
            )}
        >
            {children}
        </ErrorBoundary>
    );
}

/** A crashed effect layer means a battle without effects until the next version. */
export function FxBoundary({ children }: { children: ReactNode }) {
    const { battle } = useBattleSceneData();

    return (
        <ErrorBoundary resetKey={`${battle.version}`}>{children}</ErrorBoundary>
    );
}

// a closed dialog is not on screen: rendering it again on every battle change is waste
const KeptWhileClosed = memo(
    function KeptWhileClosed({
        children,
    }: {
        open: boolean;
        children: ReactNode;
    }) {
        return children;
    },
    (prev, next) => !prev.open && !next.open
);

/** `open` names what is open (an id or a flag): a crash closes it, the next opening starts afresh. */
export function DialogBoundary({
    open,
    onClose,
    children,
}: {
    open: string | boolean | null | undefined;
    onClose?: () => void;
    children: ReactNode;
}) {
    const t = useTranslations('battle.scene');

    const { battle } = useBattleSceneData();

    const { toast } = useBattleSceneChrome();

    const onError = () => {
        if (!open) return;

        onClose?.();
        toast.show(t('dialogFailed'));
    };

    return (
        <ErrorBoundary
            resetKey={`${battle.version}:${open || ''}`}
            onError={onError}
        >
            <KeptWhileClosed open={!!open}>{children}</KeptWhileClosed>
        </ErrorBoundary>
    );
}

function PromptFailed({ onRetry }: { onRetry: () => void }) {
    const t = useTranslations('battle.scene');

    const tc = useTranslations('common.states');

    return (
        <InNoticeStack>
            <div
                role="alert"
                className="flex min-h-12 items-center justify-between gap-2.5 border border-hud-danger/50 bg-hud-surface px-3 py-1.5 text-sm text-hud-text"
            >
                <span>{t('dialogFailed')}</span>
                <Button size="sm" onClick={onRetry}>
                    {tc('retry')}
                </Button>
            </div>
        </InNoticeStack>
    );
}

/** For a dialog the battle opens by itself: the user has no button to open it again, so a crash leaves one. */
export function PromptBoundary({ children }: { children: ReactNode }) {
    const { battle } = useBattleSceneData();

    return (
        <ErrorBoundary
            resetKey={`${battle.version}`}
            fallback={(retry) => <PromptFailed onRetry={retry} />}
        >
            {children}
        </ErrorBoundary>
    );
}

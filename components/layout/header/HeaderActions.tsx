'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ShieldCheck } from 'lucide-react';

import { UserAvatar } from '@/components/auth/UserAvatar';
import { JoinBattleButton } from '@/components/campaigns/JoinBattleButton';
import { WatchShowButton } from '@/components/campaigns/WatchShowButton';
import { HelpSearchButton } from '@/components/help/search/HelpSearchButton';
import { AbbreviationsInfoDialog } from '@/components/layout/header/AbbreviationsInfoDialog';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { WhatsNewButton } from '@/components/notifications/WhatsNewButton';
import { Button } from '@/components/ui/button';
import { useIsAdmin } from '@/lib/hooks/admin';
import { useSessionUser } from '@/lib/hooks/auth';

export function HeaderActions({
    mode = 'all',
}: {
    mode?: 'all' | 'primary' | 'secondary';
}) {
    const t = useTranslations('common.header');

    const sessionUser = useSessionUser();

    const isAdmin = useIsAdmin(sessionUser?.email ? sessionUser.id : undefined);

    return (
        <>
            {mode !== 'secondary' && <JoinBattleButton />}
            {mode !== 'secondary' && <WatchShowButton />}
            {mode !== 'secondary' && <HelpSearchButton />}
            {mode !== 'secondary' && sessionUser?.email && <WhatsNewButton />}
            {mode !== 'secondary' && sessionUser?.email && <NotificationBell />}
            {mode !== 'primary' && <AbbreviationsInfoDialog />}
            {mode !== 'secondary' && isAdmin && (
                <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="w-9 text-hud-muted hover:bg-transparent hover:text-hud-ink"
                >
                    <Link href="/admin">
                        <ShieldCheck className="size-5" />
                        <span className="sr-only">{t('adminLink')}</span>
                    </Link>
                </Button>
            )}
            {mode !== 'secondary' && (
                <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="w-9 text-hud-muted hover:bg-transparent hover:text-hud-ink"
                >
                    <Link href="/profile">
                        <UserAvatar user={sessionUser} className="size-7" />
                        <span className="sr-only">{t('profile')}</span>
                    </Link>
                </Button>
            )}
        </>
    );
}

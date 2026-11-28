'use client';

import { useTranslations } from 'next-intl';

import { ProfileSectionCard } from '@/components/profile/ProfileSectionCard';
import { Button } from '@/components/ui/button';
import { useProfileActions } from '@/lib/hooks/auth';

export function ProfileAccountActions() {
    const t = useTranslations('auth.profileSummary');

    const actions = useProfileActions();

    return (
        <ProfileSectionCard title={t('accountActions')}>
            <div className="flex flex-col gap-3">
                <div className="space-y-1">
                    <Button
                        type="button"
                        variant="ghost"
                        className="h-auto p-0"
                        onClick={actions.switchAccount}
                    >
                        {t('switchAccount')}
                    </Button>
                    <p className="text-sm text-hud-soft">
                        {t('switchAccountHint')}
                    </p>
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    className="h-auto self-start p-0"
                    onClick={actions.signOut}
                >
                    {t('signOut')}
                </Button>
            </div>
        </ProfileSectionCard>
    );
}

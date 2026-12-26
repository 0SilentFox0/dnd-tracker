'use client';

import { useTranslations } from 'next-intl';

import { WaitingNotice } from '@/components/hud';
import { Button } from '@/components/ui/button';

export function CheckWaitingBanner({
    names,
    onExpand,
}: {
    names: readonly string[];
    /** Present when the viewer has a roll that is folded away */
    onExpand?: () => void;
}) {
    const t = useTranslations('battle.checkRoll');

    return (
        <>
            {names.length > 0 && (
                <WaitingNotice>
                    {t('waiting', { names: names.join(', ') })}
                </WaitingNotice>
            )}
            {onExpand && (
                <Button variant="outline" onClick={onExpand}>
                    {t('expand')}
                </Button>
            )}
        </>
    );
}

'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useInitiativeSwapPrompt } from '@/systems/d20/hooks/battle/useInitiativeSwap';

export function InitiativeSwapPrompt() {
    const t = useTranslations('battleD20.initiativeSwap');

    const prompt = useInitiativeSwapPrompt();

    if (!prompt.open) return null;

    return (
        <ResponsiveDialog
            open
            onOpenChange={() => undefined}
            dismissible={false}
            hud
            title={t('promptTitle', { actor: prompt.actorName })}
            description={t('promptDescription', { actor: prompt.actorName })}
            footer={
                <>
                    <Button
                        variant="ghost"
                        disabled={prompt.isSubmitting}
                        onClick={prompt.decline}
                    >
                        {t('decline')}
                    </Button>
                    <Button
                        disabled={prompt.isSubmitting}
                        onClick={prompt.accept}
                    >
                        {t('accept')}
                    </Button>
                </>
            }
        />
    );
}

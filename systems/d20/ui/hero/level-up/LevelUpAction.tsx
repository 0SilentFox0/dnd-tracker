import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ClassLevelUpDialog } from './ClassLevelUpDialog';

import type { HeroLevelUpProps } from '@/components/systems/types';
import { Button } from '@/components/ui/button';
import { Presence } from '@/components/ui/presence';

export function LevelUpAction({
    level,
    maxLevel,
    onLevelUp,
    target,
}: HeroLevelUpProps) {
    const t = useTranslations('characterProfile.levelUp');

    const [open, setOpen] = useState(false);

    if (level >= maxLevel) return null;

    return (
        <>
            <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={target ? () => setOpen(true) : onLevelUp}
            >
                {t('action')}
            </Button>
            {target && (
                <Presence show={open}>
                    {(o) => (
                        <ClassLevelUpDialog
                            open={o}
                            onOpenChange={setOpen}
                            {...target}
                        />
                    )}
                </Presence>
            )}
        </>
    );
}

'use client';

import { useTranslations } from 'next-intl';

import { ScrollBlock } from './ScrollBlock';

import { BattleLog } from '@/components/battle/log/BattleLog';
import { DialogBoundary } from '@/components/battle/scene/BattleBoundaries';
import { useBattleSceneChrome } from '@/lib/hooks/battle';

export function LogBlock() {
    const t = useTranslations('battleInterface.blocks');

    const { log } = useBattleSceneChrome();

    return (
        <ScrollBlock block="log" name={t('log')}>
            <DialogBoundary open onClose={log.close}>
                <BattleLog key={log.focus ?? 'latest'} />
            </DialogBoundary>
        </ScrollBlock>
    );
}

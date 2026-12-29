'use client';

import { useTranslations } from 'next-intl';

import { ScrollBlock } from './ScrollBlock';

import { BattleLog } from '@/components/battle/log/BattleLog';
import { DialogBoundary } from '@/components/battle/scene/BattleBoundaries';
import { useBattleSceneChrome } from '@/lib/hooks/battle';

export function LogBlock({
    block = 'log',
}: {
    block?: 'log' | 'log~2';
}) {
    const t = useTranslations('battleInterface');

    const { log } = useBattleSceneChrome();

    return (
        <ScrollBlock
            block={block}
            name={
                block === 'log'
                    ? t('blocks.log')
                    : t('copyName', { name: t('blocks.log') })
            }
        >
            <DialogBoundary open onClose={log.close}>
                <BattleLog key={log.focus ?? 'latest'} />
            </DialogBoundary>
        </ScrollBlock>
    );
}

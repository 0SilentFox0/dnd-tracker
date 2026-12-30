'use client';

import { useTranslations } from 'next-intl';

import { ScrollBlock } from './ScrollBlock';

import { ParticipantList } from '@/components/battle/participants/ParticipantList';
import { ParticipantSide } from '@/lib/constants/battle';

export function PartyBlock({
    block = 'party',
}: {
    block?: 'party' | 'party~2';
}) {
    const t = useTranslations('battleInterface');

    return (
        <ScrollBlock
            block={block}
            name={
                block === 'party'
                    ? t('blocks.party')
                    : t('copyName', { name: t('blocks.party') })
            }
        >
            <ParticipantList side={ParticipantSide.ALLY} className="px-0" />
        </ScrollBlock>
    );
}

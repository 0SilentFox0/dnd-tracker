'use client';

import { useTranslations } from 'next-intl';

import { ScrollBlock } from './ScrollBlock';

import { ParticipantList } from '@/components/battle/participants/ParticipantList';
import { ParticipantSide } from '@/lib/constants/battle';

export function PartyBlock() {
    const t = useTranslations('battleInterface.blocks');

    return (
        <ScrollBlock block="party" name={t('party')}>
            <ParticipantList side={ParticipantSide.ALLY} className="px-0" />
        </ScrollBlock>
    );
}

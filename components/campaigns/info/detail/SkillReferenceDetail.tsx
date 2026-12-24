'use client';

import { useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';

import { AppearanceBlock } from './AppearanceBlock';
import {
    DetailChip,
    DetailHeader,
    DetailRoot,
    DetailSection,
} from './DetailParts';

import { useTranslator } from '@/lib/i18n/use-translator';
import { formatMechanicsSkill } from '@/lib/utils/campaigns/info-reference';
import type { SkillForReference } from '@/types/info-reference';

export function SkillReferenceDetail({ item }: { item: SkillForReference }) {
    const ts = useTranslations('dashboard.reference.skill');

    const translate = useTranslator();

    return (
        <DetailRoot>
            <DetailHeader
                icon={item.icon}
                name={item.name}
                fallback={<Sparkles className="size-7" />}
                chips={
                    item.mainSkillName && (
                        <DetailChip color={item.mainSkillColor}>
                            {item.mainSkillName}
                        </DetailChip>
                    )
                }
            />
            <AppearanceBlock
                kind="skill"
                text={item.appearanceDescription ?? ''}
                canEdit={false}
            />
            {item.description && (
                <DetailSection title={ts('description')}>
                    {item.description}
                </DetailSection>
            )}
            <DetailSection title={ts('how')}>
                {formatMechanicsSkill(item, translate)}
            </DetailSection>
        </DetailRoot>
    );
}

'use client';

import { useTranslations } from 'next-intl';
import {
    BookOpen,
    ChevronsUpDown,
    History,
    MessageSquare,
    ScrollText,
    Tags,
} from 'lucide-react';

import type { ActionsMenuItem } from '@/components/common/entity/ActionsMenu';
import type { SectionCollapse } from '@/lib/hooks/scenario';

type Options = {
    campaignId: string;
    /** Actions that fold into the menu on phones; they already carry the AI item. */
    compact?: ActionsMenuItem[];
    collapse: SectionCollapse;
    on: {
        versions?: () => void;
        sheet?: (name: 'entities' | 'summary') => void;
        openAi?: () => void;
    };
};

export function useSceneMenu({
    campaignId,
    compact,
    collapse,
    on,
}: Options): ActionsMenuItem[] {
    const t = useTranslations('scenario.pageBody');

    const td = useTranslations('scenarioDesk');

    const ts = useTranslations('scenario.summary');

    const { sheet, openAi, versions } = on;

    return [
        ...(compact ?? []),
        ...(sheet
            ? [
                  {
                      label: td('entities.title'),
                      icon: Tags,
                      onSelect: () => sheet('entities'),
                      takesFocus: true,
                  },
                  {
                      label: ts('title'),
                      icon: ScrollText,
                      onSelect: () => sheet('summary'),
                      takesFocus: true,
                  },
              ]
            : []),
        ...(openAi && !compact
            ? [{ label: t('openAi'), icon: MessageSquare, onSelect: openAi }]
            : []),
        ...(versions
            ? [
                  {
                      label: t('versions'),
                      icon: History,
                      onSelect: versions,
                      separatorBefore: !!compact?.length,
                  },
              ]
            : []),
        {
            label: collapse.showPlayed
                ? t('collapsePlayed')
                : t('expandPlayed'),
            icon: ChevronsUpDown,
            onSelect: () => collapse.setShowPlayed(!collapse.showPlayed),
        },
        {
            label: t('toIndex'),
            icon: BookOpen,
            href: `/campaigns/${campaignId}/dm/scenario`,
            separatorBefore: true,
        },
    ];
}

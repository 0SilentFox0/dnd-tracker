import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Printer } from 'lucide-react';

import { DeleteAllButton } from '@/components/common/dialogs/DeleteAllButton';
import { ContentTransferButtons } from '@/components/content-import/shared/ContentTransferButtons';
import { Button } from '@/components/ui/button';

export function SkillsListActions({
    campaignId,
    newSkillHref,
    skillCount,
    onDeleteAll,
}: {
    campaignId: string;
    newSkillHref: string;
    skillCount: number;
    onDeleteAll: () => Promise<unknown>;
}) {
    const t = useTranslations('skills.page');

    return (
        <>
            <ContentTransferButtons
                campaignId={campaignId}
                kind="skills"
                iconOnly
            />
            <Button
                variant="outline"
                className="text-xs whitespace-nowrap sm:text-sm"
                asChild
            >
                <Link href={`/campaigns/${campaignId}/dm/system/main-skills`}>
                    {t('newMainSkill')}
                </Link>
            </Button>
            <Button className="text-xs whitespace-nowrap sm:text-sm" asChild>
                <Link href={newSkillHref}>{t('newSkill')}</Link>
            </Button>
            {skillCount > 0 && (
                <Button
                    variant="outline"
                    className="text-xs whitespace-nowrap sm:text-sm"
                    asChild
                >
                    <Link
                        href={`/campaigns/${campaignId}/dm/print/skills`}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <Printer className="mr-1 h-4 w-4" />
                        {t('print')}
                    </Link>
                </Button>
            )}
            <DeleteAllButton
                count={skillCount}
                noun={t('deleteAllNouns')}
                confirm={{
                    description: t('deleteAllDescription', {
                        count: skillCount,
                    }),
                }}
                actions={{ onConfirm: onDeleteAll }}
            />
        </>
    );
}

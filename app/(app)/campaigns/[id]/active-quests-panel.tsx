import { ActiveQuests } from '@/components/quests/ActiveQuests';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { readActiveQuestSummary } from '@/lib/server/quests/store';

export async function ActiveQuestsPanel({
    campaignId,
    isDM,
}: {
    campaignId: string;
    isDM: boolean;
}) {
    const [t, summary] = await Promise.all([
        getTranslator(await getRequestLocale(), 'quests'),
        readActiveQuestSummary(campaignId, isDM),
    ]);

    return (
        <ActiveQuests
            campaignId={campaignId}
            isDM={isDM}
            summary={summary}
            t={t}
        />
    );
}

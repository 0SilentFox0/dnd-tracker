import { ErrorState } from '@/components/common/states';
import { HudPage, HudPanel } from '@/components/hud/page';
import type { Translator } from '@/lib/i18n/translate/translator';

export function CampaignsDbError({ t }: { t: Translator }) {
    return (
        <HudPage>
            <HudPanel className="space-y-3">
                <h2 className="hud-sc text-xl text-hud-ink">
                    {t('page.dbError.title')}
                </h2>
                <ErrorState error={new Error(t('page.dbError.message'))} />
                <div className="rounded-lg bg-hud-field p-4">
                    <p className="mb-2 text-sm font-semibold text-hud-ink">
                        {t('page.dbError.fixTitle')}
                    </p>
                    <ol className="list-inside list-decimal space-y-1 text-sm text-hud-bone">
                        <li>{t('page.dbError.steps.dashboard')}</li>
                        <li>{t('page.dbError.steps.pooling')}</li>
                        <li>{t('page.dbError.steps.env')}</li>
                        <li>{t('page.dbError.steps.restart')}</li>
                    </ol>
                </div>
            </HudPanel>
        </HudPage>
    );
}

'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { battleFormId } from '@/components/battle/setup/form/battle-form-tabs';
import { Button } from '@/components/ui/button';

const SUBMIT_FIT =
    'min-w-0 flex-1 basis-0 truncate px-3 sm:flex-none sm:basis-auto';

interface Props {
    campaignId: string;
    isEdit: boolean;
    saving: boolean;
    locked: boolean;
}

export function SetupActions({ campaignId, isEdit, saving, locked }: Props) {
    const t = useTranslations('battleSetup.form');

    const tActions = useTranslations('common.actions');

    const formId = battleFormId(isEdit);

    return (
        <>
            <Button
                type="button"
                variant="outline"
                className="hidden sm:inline-flex"
                asChild
            >
                <Link href={`/campaigns/${campaignId}/dm/battles`}>
                    {tActions('cancel')}
                </Link>
            </Button>
            {!isEdit && (
                <Button
                    type="submit"
                    form={formId}
                    name="intent"
                    value="start"
                    variant="outline"
                    className={SUBMIT_FIT}
                    disabled={saving}
                >
                    {t('createAndStart')}
                </Button>
            )}
            <Button
                type="submit"
                form={formId}
                className={SUBMIT_FIT}
                disabled={saving || locked}
            >
                {isEdit
                    ? saving
                        ? tActions('saving')
                        : t('saveChanges')
                    : saving
                      ? tActions('creating')
                      : t('title.create')}
            </Button>
        </>
    );
}

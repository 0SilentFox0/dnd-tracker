'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { FORM_ID } from './artifact-set-form-tabs';

import { withAbilityErrors } from '@/components/abilities';
import { Button } from '@/components/ui/button';
import { useTranslator } from '@/lib/hooks/systems-kit';
import type { useArtifactSetForm } from '@/systems/artifactsets/hooks';

export function ArtifactSetFormActions({
    listHref,
    setId,
    editor,
}: {
    listHref: string;
    setId?: string;
    editor: ReturnType<typeof useArtifactSetForm>;
}) {
    const t = useTranslations('artifacts.sets.form');

    const ta = useTranslator('abilityEditor');

    const tCommon = useTranslations('common');

    return (
        <>
            <Button type="button" variant="outline" asChild>
                <Link href={listHref}>{tCommon('actions.cancel')}</Link>
            </Button>
            <Button
                type="submit"
                form={FORM_ID}
                disabled={editor.status.isBusy || !editor.abilities.valid}
            >
                {editor.status.isBusy
                    ? t('saving')
                    : withAbilityErrors(
                          setId ? t('saveChanges') : t('create'),
                          editor.abilities.errors,
                          ta
                      )}
            </Button>
        </>
    );
}

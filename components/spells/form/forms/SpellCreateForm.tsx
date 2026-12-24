'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { HudFormPage } from '@/components/hud/form';
import { SpellFormBody } from '@/components/spells/form/forms/SpellFormBody';
import { SpellFormPreview } from '@/components/spells/form/preview/SpellFormPreview';
import { Button } from '@/components/ui/button';
import { useNotify, useUnsavedChangesGuard } from '@/lib/hooks/common';
import {
    useCreateSpell,
    useSpellGroups,
    useSpellIssueText,
} from '@/lib/hooks/spells';
import { useSpellFormState } from '@/lib/hooks/spells/useSpellFormState';
import { formToPayload, spellFormIssue } from '@/lib/utils/spells/model/form';

const FORM_ID = 'spell-form';

export function SpellCreateForm({ campaignId: id }: { campaignId: string }) {
    const t = useTranslations('spellEditor.page');

    const tc = useTranslations('common');

    const notify = useNotify();

    const issueText = useSpellIssueText();

    const router = useRouter();

    const listHref = `/campaigns/${id}/dm/spells`;

    const form = useSpellFormState();

    const { data: spellGroups = [] } = useSpellGroups(id);

    const createSpellMutation = useCreateSpell(id);

    // stays busy after the answer until the list opens: a second click would create a copy
    const saving =
        createSpellMutation.isPending || createSpellMutation.isSuccess;

    useUnsavedChangesGuard(form.dirty && !createSpellMutation.isSuccess);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (saving) return;

        const problem = spellFormIssue(form.data);

        if (problem) {
            void notify(issueText(problem));

            return;
        }

        createSpellMutation.mutate(formToPayload(form.data), {
            onSuccess: () => router.push(listHref),
            onError: (error) => console.error('Error creating spell:', error),
        });
    };

    return (
        <HudFormPage
            width="wide"
            options={{ flat: true }}
            header={{
                title: t('createTitle'),
                back: { href: listHref, label: tc('dmSections.spells') },
            }}
            actions={
                <>
                    <Button
                        type="submit"
                        form={FORM_ID}
                        disabled={saving}
                    >
                        {saving
                            ? tc('actions.saving')
                            : t('createSubmit')}
                    </Button>
                </>
            }
            side={
                <SpellFormPreview
                        data={form.data}
                        groups={spellGroups}
                    />
            }
        >
            <SpellFormBody
                campaignId={id}
                form={form}
                spellGroups={spellGroups}
                submit={{
                    id: FORM_ID,
                    onSubmit: handleSubmit,
                    error:
                        (createSpellMutation.error as Error)?.message ?? null,
                }}
            />
        </HudFormPage>
    );
}

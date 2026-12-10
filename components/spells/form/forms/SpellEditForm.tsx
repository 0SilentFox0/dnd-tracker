'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { LoadingState } from '@/components/common/states';
import { SourceNotes } from '@/components/content-import/shared/SourceNotes';
import { HudFormDeleteButton, HudFormPage } from '@/components/hud/form';
import { SpellFormBody } from '@/components/spells/form/forms/SpellFormBody';
import { SpellFormPreview } from '@/components/spells/form/preview/SpellFormPreview';
import type { SpellFormData } from '@/components/spells/form/spell-form-defaults';
import { getDefaultSpellFormData } from '@/components/spells/form/spell-form-defaults';
import { Button } from '@/components/ui/button';
import { useNotify } from '@/lib/hooks/common';
import {
    useDeleteSpell,
    useSpell,
    useSpellFormSync,
    useSpellGroups,
    useSpellIssueText,
    useUpdateSpell,
} from '@/lib/hooks/spells';
import {
    formToPayload,
    spellFormIssue,
    spellToForm,
} from '@/lib/utils/spells/model/form';

const FORM_ID = 'spell-form';

export function SpellEditForm({
    campaignId: id,
    spellId,
}: {
    campaignId: string;
    spellId: string;
}) {
    const t = useTranslations();

    const notify = useNotify();

    const router = useRouter();

    const listHref = `/campaigns/${id}/dm/spells`;

    const viewHref = `${listHref}/${spellId}`;

    const issueText = useSpellIssueText();

    const [formData, setFormData] = useState<SpellFormData>(
        getDefaultSpellFormData
    );

    const { data: spell, isLoading: fetching } = useSpell(id, spellId);

    const { data: spellGroups = [] } = useSpellGroups(id);

    const updateSpellMutation = useUpdateSpell(id, spellId);

    const deleteSpellMutation = useDeleteSpell(id, spellId);

    useSpellFormSync(spell, setFormData, spellToForm);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (updateSpellMutation.isPending) return;

        const problem = spellFormIssue(formData);

        if (problem) {
            void notify(issueText(problem));

            return;
        }

        updateSpellMutation.mutate(formToPayload(formData), {
            onSuccess: () => router.push(viewHref),
            onError: (error) => console.error('Error updating spell:', error),
        });
    };

    const handleDelete = () => {
        deleteSpellMutation.mutate(undefined, {
            onSuccess: () => {
                router.push(listHref);
            },
            onError: (error) => {
                console.error('Error deleting spell:', error);
            },
        });
    };

    if (fetching) {
        return (
            <HudFormPage header={{ title: t('spellEditor.page.editTitle') }}>
                <div className="px-4 py-3">
                    <LoadingState
                        count={6}
                        label={t('spellEditor.page.loading')}
                    />
                </div>
            </HudFormPage>
        );
    }

    return (
        <HudFormPage
            width="wide"
            options={{ flat: true }}
            header={{
                title: t('spellEditor.page.editTitleNamed', {
                    name: formData.name ?? '',
                }),
                back: { href: viewHref, label: t('spellEditor.page.backToView') },
            }}
            actions={
                <>
                    <Button
                        type="submit"
                        form={FORM_ID}
                        disabled={updateSpellMutation.isPending}
                    >
                        {updateSpellMutation.isPending
                            ? t('common.actions.saving')
                            : t('spellEditor.page.editSubmit')}
                    </Button>
                    <HudFormDeleteButton
                        label={t('common.actions.delete')}
                        disabled={deleteSpellMutation.isPending}
                        confirm={{
                            title: t('spellEditor.page.deleteConfirm'),
                            confirmLabel: t('common.actions.delete'),
                        }}
                        onDelete={handleDelete}
                    />
                </>
            }
            side={
                <>
                    <SpellFormPreview
                        data={formData}
                        groups={spellGroups}
                    />
                    <SourceNotes
                        campaignId={id}
                        kind="spells"
                        targetId={spellId}
                    />
                </>
            }
        >
            <SpellFormBody
                campaignId={id}
                spellId={spellId}
                form={{ data: formData, set: setFormData }}
                spellGroups={spellGroups}
                submit={{
                    id: FORM_ID,
                    onSubmit: handleSubmit,
                    error:
                        (updateSpellMutation.error as Error)?.message ||
                        (deleteSpellMutation.error as Error)?.message ||
                        null,
                }}
            />
        </HudFormPage>
    );
}

'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { LoadingState, QueryState } from '@/components/common/states';
import { SourceNotes } from '@/components/content-import/shared/SourceNotes';
import { HudFormDeleteButton, HudFormPage } from '@/components/hud/form';
import { SpellFormBody } from '@/components/spells/form/forms/SpellFormBody';
import { SpellFormPreview } from '@/components/spells/form/preview/SpellFormPreview';
import { Button } from '@/components/ui/button';
import {
    useContentSave,
    useFormGuard,
    useNavigateFresh,
    useNotify,
} from '@/lib/hooks/common';
import {
    useDeleteSpell,
    useSpell,
    useSpellGroups,
    useSpellIssueText,
    useUpdateSpell,
} from '@/lib/hooks/spells';
import { useSpellFormState } from '@/lib/hooks/spells/useSpellFormState';
import { usePageLimitRules } from '@/lib/hooks/systems';
import { systemLimitsOf } from '@/lib/utils/rules/systems/limits';
import {
    spellEditPatch,
    spellFormIssue,
    spellGroupsOf,
} from '@/lib/utils/spells/model/form';

const FORM_ID = 'spell-form';

function SpellPending({ query }: { query: ReturnType<typeof useSpell> }) {
    const t = useTranslations('spellEditor.page');

    return (
        <HudFormPage header={{ title: t('editTitle') }}>
            <div className="px-4 py-3">
                <QueryState
                    query={query}
                    loading={<LoadingState count={6} label={t('loading')} />}
                >
                    {() => null}
                </QueryState>
            </div>
        </HudFormPage>
    );
}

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

    const navigateFresh = useNavigateFresh();

    const listHref = `/campaigns/${id}/dm/spells`;

    const viewHref = `${listHref}/${spellId}`;

    const issueText = useSpellIssueText();

    const query = useSpell(id, spellId);

    const form = useSpellFormState(query.data);

    const limits = systemLimitsOf(usePageLimitRules());

    const { data: spellGroups = [] } = useSpellGroups(id);

    const updateSpellMutation = useUpdateSpell(id, spellId);

    const deleteSpellMutation = useDeleteSpell(id, spellId);

    useFormGuard(
        form.dirty && !deleteSpellMutation.isSuccess,
        updateSpellMutation.isSuccess
    );

    const saveContent = useContentSave();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (updateSpellMutation.isPending) return;

        const problem = spellFormIssue(form.data, limits, form.seed);

        if (problem) {
            void notify(issueText(problem));

            return;
        }

        if (!form.stored) return;

        try {
            const written = await saveContent(
                spellEditPatch(form.seed, form.data, form.stored),
                form.rebasing(updateSpellMutation.mutateAsync),
                spellGroupsOf(form.seed, form.data)
            );

            if (written) navigateFresh(viewHref);
        } catch (error) {
            console.error('Error updating spell:', error);
        }
    };

    const handleDelete = () => {
        deleteSpellMutation.mutate(undefined, {
            onSuccess: () => router.push(listHref),
            onError: (error) => console.error('Error deleting spell:', error),
        });
    };

    if (!query.data) return <SpellPending query={query} />;

    return (
        <HudFormPage
            width="wide"
            options={{ flat: true }}
            header={{
                title: t('spellEditor.page.editTitleNamed', {
                    name: form.data.name ?? '',
                }),
                back: {
                    href: viewHref,
                    label: t('spellEditor.page.backToView'),
                },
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
                    <SpellFormPreview data={form.data} groups={spellGroups} />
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
                form={form}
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

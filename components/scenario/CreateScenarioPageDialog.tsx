'use client';

import { useTranslations } from 'next-intl';

import { CharacterSelect } from './chips/CharacterSelect';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { PAGE_KINDS } from '@/lib/constants/campaign/scenario';
import { useDraftState } from '@/lib/hooks/common';
import type {
    CreateScenarioPageData,
    ScenarioPageKind,
} from '@/types/campaign/scenario';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    campaignId: string;
    pending: boolean;
    onSubmit: (data: CreateScenarioPageData) => void;
};

const INITIAL = {
    kind: 'scene' as ScenarioPageKind,
    title: '',
    arc: '',
    characterId: '',
};

export function CreateScenarioPageDialog({
    open,
    onOpenChange,
    campaignId,
    pending,
    onSubmit,
}: Props) {
    const tf = useTranslations('common.form');

    const t = useTranslations('scenario.create');

    const tKinds = useTranslations('scenario.pageKinds');

    const kindOptions = PAGE_KINDS.map((k) => ({ value: k, label: tKinds(k) }));

    const { draft, set } = useDraftState(INITIAL);

    const { kind, title, arc, characterId } = draft;

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                title: t('title'),
            }}
            submit={{
                label: t('submit'),
                canSubmit: !!title.trim(),
                hint: tf('titleRequired'),
                pending,
            }}
            form={{ id: 'scenario-create-form', className: 'space-y-4' }}
            onSubmit={() =>
                onSubmit({
                    kind,
                    title: title.trim(),
                    arc: kind === 'scene' ? arc.trim() || null : null,
                    characterId: kind === 'hero' ? characterId || null : null,
                })
            }
        >
            <div className="space-y-1.5">
                <Label htmlFor="scenario-kind">{t('kind')}</Label>
                <SelectField
                    id="scenario-kind"
                    value={kind}
                    onValueChange={(v) => set('kind', v as ScenarioPageKind)}
                    options={kindOptions}
                />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="scenario-title">{t('name')}</Label>
                <Input
                    id="scenario-title"
                    required
                    value={title}
                    onChange={(e) => set('title', e.target.value)}
                    maxLength={200}
                />
            </div>
            {kind === 'scene' && (
                <div className="space-y-1.5">
                    <Label htmlFor="scenario-arc">{t('arc')}</Label>
                    <Input
                        id="scenario-arc"
                        value={arc}
                        onChange={(e) => set('arc', e.target.value)}
                        placeholder={t('arcPlaceholder')}
                        maxLength={120}
                    />
                </div>
            )}
            {kind === 'hero' && (
                <div className="space-y-1.5">
                    <Label htmlFor="scenario-character">{t('character')}</Label>
                    <CharacterSelect
                        campaignId={campaignId}
                        id="scenario-character"
                        value={characterId}
                        onValueChange={(v) => set('characterId', v)}
                        enabled={open}
                    />
                </div>
            )}
        </FormDialog>
    );
}

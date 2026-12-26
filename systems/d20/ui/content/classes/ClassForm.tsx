'use client';

import { useTranslations } from 'next-intl';

import { ClassBasicsTab } from './ClassBasicsTab';
import { ClassColumnsEditor } from './ClassColumnsEditor';
import { ClassFeaturesEditor } from './ClassFeaturesEditor';
import { ClassFormActions } from './ClassFormActions';
import { ClassFormSide } from './ClassFormSide';
import { ClassProgressionMap } from './progression';
import { SubclassesEditor } from './SubclassesEditor';

import { HudForm, HudFormPage, type HudTab } from '@/components/hud/form';
import { useClassForm } from '@/systems/d20/hooks/classes/useClassForm';
import { useClassFormDerived } from '@/systems/d20/hooks/classes/useClassFormDerived';
import {
    type ClassFormTabId,
    useClassFormTab,
} from '@/systems/d20/hooks/classes/useClassFormTab';
import { useClassFormValidity } from '@/systems/d20/hooks/classes/useClassFormValidity';
import type { GameClassData } from '@/systems/d20/types/classes';

const FORM_ID = 'class-form';

export function ClassForm({
    campaignId,
    gameClass,
}: {
    campaignId: string;
    gameClass: GameClassData;
}) {
    const t = useTranslations();

    const { id, ...initial } = gameClass;

    const editor = useClassForm(campaignId, id, initial);

    const { invalid, track } = useClassFormValidity(editor.abilities.setErrors);

    const { data, set } = editor.form;

    const { tab, setTab, openLevel } = useClassFormTab();

    const { progression, preview } = useClassFormDerived(id, data);

    const tabs: HudTab<ClassFormTabId>[] = [
        {
            id: 'basics',
            label: t('common.tabs.basic'),
            content: (
                <ClassBasicsTab form={editor.form} campaignId={campaignId} />
            ),
        },
        {
            id: 'map',
            wide: true,
            label: t('classes.form.tabs.map'),
            content: (
                <ClassProgressionMap
                    progression={progression}
                    actions={{
                        onOpenLevel: openLevel,
                    }}
                />
            ),
        },
        {
            id: 'table',
            wide: true,
            label: t('classes.form.tabs.table'),
            content: (
                <ClassColumnsEditor
                    value={data.columns ?? []}
                    onChange={(columns) =>
                        set((prev) => ({ ...prev, columns }))
                    }
                />
            ),
        },
        {
            id: 'features',
            label: t('classes.form.tabs.features'),
            invalid: invalid.features,
            content: (
                <ClassFeaturesEditor
                    campaignId={campaignId}
                    value={data.features}
                    onChange={(features) =>
                        set((prev) => ({ ...prev, features }))
                    }
                    onValidityChange={track('features')}
                    classColumns={data.columns ?? []}
                />
            ),
        },
        {
            id: 'subclasses',
            label: t('classes.form.tabs.subclasses'),
            invalid: invalid.subclasses,
            content: (
                <SubclassesEditor
                    campaignId={campaignId}
                    form={editor.form}
                    onValidityChange={track('subclasses')}
                />
            ),
        },
    ];

    return (
        <HudFormPage
            width="wide"
            options={{ flat: true }}
            header={{
                title: t('classes.form.title'),
                aside: t('classes.form.aside'),
                back: {
                    href: `/campaigns/${campaignId}/dm/classes`,
                    label: t('common.dmSections.classes'),
                },
            }}
            actions={<ClassFormActions formId={FORM_ID} editor={editor} />}
            side={
                <ClassFormSide
                    campaignId={campaignId}
                    classId={id}
                    data={data}
                    preview={preview}
                />
            }
        >
            <HudForm
                id={FORM_ID}
                onSubmit={editor.actions.submit}
                tabs={tabs}
                tab={tab}
                onTabChange={setTab}
                tabStyles={{ variant: 'rail', content: 'hud-form-panel' }}
            />
        </HudFormPage>
    );
}

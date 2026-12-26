'use client';

import type { FormEvent } from 'react';

import { SystemSection } from '../sections/SystemSection';
import {
    ModuleWizard,
    moduleWizardKey,
} from '../system/ModuleWizard';
import { useRulesBuilder } from './builder-context';
import { DependencyNotes } from './DependencyNotes';

import { useCampaignModules } from '@/lib/hooks/campaigns';
import { MODULES_KEY } from '@/lib/utils/rules/builder/modules-entry';

function SystemPanel() {
    const { form, rules } = useRulesBuilder();

    return (
        <SystemSection
            form={form}
            locked={rules.systemLocked}
            dirty={rules.isDirty}
        />
    );
}

function ModulesPanel() {
    const { campaignId, form, rules } = useRulesBuilder();

    const modules = useCampaignModules(campaignId);

    const { system } = form.data;

    return (
        <ModuleWizard
            key={moduleWizardKey(system)}
            system={system}
            modules={modules}
            isDirty={rules.isDirty}
        />
    );
}

export function SubgroupPanel({
    sectionKeys,
}: {
    sectionKeys: readonly string[];
}) {
    const { form, editors } = useRulesBuilder();

    const onSubmit = (e: FormEvent<HTMLFormElement>) => e.preventDefault();

    return (
        <form className="hud-form" onSubmit={onSubmit}>
            <div className="[container-type:inline-size] min-w-0">
                <DependencyNotes sectionKeys={sectionKeys} />
                {sectionKeys.map((key) => {
                    if (key === 'system') return <SystemPanel key={key} />;

                    if (key === MODULES_KEY) return <ModulesPanel key={key} />;

                    const Section = editors[key];

                    return Section && <Section key={key} form={form} />;
                })}
            </div>
        </form>
    );
}

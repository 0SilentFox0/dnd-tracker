'use client';

import type { FormEvent } from 'react';

import { SystemSection } from '../sections/SystemSection';
import { useRulesBuilder } from './builder-context';
import { DependencyNotes } from './DependencyNotes';

import { useCampaignModules } from '@/lib/hooks/campaigns';

function SystemPanel() {
    const { campaignId, form, rules } = useRulesBuilder();

    const modules = useCampaignModules(campaignId);

    return (
        <SystemSection
            form={form}
            locked={rules.systemLocked}
            modules={modules}
            dirty={rules.isDirty}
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
                    const Section = editors[key];

                    return key === 'system' ? (
                        <SystemPanel key={key} />
                    ) : (
                        Section && <Section key={key} form={form} />
                    );
                })}
            </div>
        </form>
    );
}

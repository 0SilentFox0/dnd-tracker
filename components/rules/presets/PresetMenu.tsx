'use client';

import { PresetConfirm } from './PresetConfirm';
import { PresetTrigger } from './PresetTrigger';

import { useRulesBuilder } from '@/components/rules/builder/builder-context';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { type PresetChoice, usePresetDraft } from '@/lib/hooks/rule-presets';
import { useTranslator } from '@/lib/i18n/react/use-translator';

/** Mounted by a press on the trigger, so it opens at once */
export function PresetMenu() {
    const t = useTranslator('rulePresets');

    const { rules, form, labelOf } = useRulesBuilder();

    const { presets, pending, choose, confirm, cancel } = usePresetDraft(form);

    const textOf = (choice: PresetChoice, part: 'name' | 'description') =>
        t(
            choice === 'standard'
                ? `standard.${part}`
                : `presets.${choice}.${part}`
        );

    return (
        <>
            <DropdownMenu defaultOpen>
                <DropdownMenuTrigger asChild>
                    <PresetTrigger />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                    {(['standard', ...presets] as const).map((choice) => (
                        <DropdownMenuItem
                            key={choice}
                            className="block"
                            onSelect={() => choose(choice)}
                        >
                            <span className="block">
                                {textOf(choice, 'name')}
                            </span>
                            <span className="block text-sm text-hud-muted">
                                {textOf(choice, 'description')}
                            </span>
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
            {pending && (
                <PresetConfirm
                    title={textOf(pending.choice, 'name')}
                    sections={pending.changed.map(labelOf)}
                    removed={pending.removed}
                    overwrites={pending.changed.some((key) =>
                        rules.dirtyKeys.includes(key)
                    )}
                    onConfirm={confirm}
                    onCancel={cancel}
                />
            )}
        </>
    );
}

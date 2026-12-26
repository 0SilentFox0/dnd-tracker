'use client';

import Link from 'next/link';

import { useRulesBuilder } from './builder-context';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    sectionLocation,
    unmetDependencies,
} from '@/lib/utils/rules/builder/group-view';

export function DependencyNotes({
    sectionKeys,
}: {
    sectionKeys: readonly string[];
}) {
    const t = useTranslator('rules');

    const tb = useTranslator('rulesBuilder');

    const { active, form, labelOf, hrefOf } = useRulesBuilder();

    const unmet = unmetDependencies(sectionKeys, active, form.data);

    if (unmet.length === 0) return null;

    const nameOf = (path: string) => {
        const [section = '', item = ''] = path.split('.');

        const key = `sections.${section}.${item}`;

        return t.has(key) ? t(key) : labelOf(section);
    };

    return (
        <ul
            data-slot="rules-dependencies"
            className="mb-3 space-y-1 rounded-lg px-3 py-2 text-sm text-hud-muted shadow-[inset_0_0_0_1px_var(--color-hud-edge)]"
        >
            {unmet.map(({ path, needs }) => {
                const { group, subgroup } = sectionLocation(
                    needs.path.split('.')[0] ?? '',
                    active
                );

                return (
                    <li key={path}>
                        {tb('builder.needs', { rule: nameOf(path) })}{' '}
                        <Link
                            href={hrefOf(group, subgroup)}
                            className="text-hud-ink underline underline-offset-2"
                        >
                            {nameOf(needs.path)}
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}

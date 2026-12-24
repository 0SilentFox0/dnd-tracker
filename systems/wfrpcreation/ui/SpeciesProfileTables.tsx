'use client';

import { useTranslations } from 'next-intl';

import { AppearanceEditor } from './AppearanceEditor';
import { type TableRow, TableRowsEditor } from './TableRowsEditor';

import type { SpeciesProfile } from '@/systems/wfrp/rules/creation';

const toRows = <K extends string>(
    rows: ({ max: number } & Record<K, string>)[],
    key: K
): TableRow[] => rows.map((r) => ({ max: r.max, id: r[key] }));

type Option = { value: string; label: string };

export function ProfileTables({
    profile,
    edit,
    careerOptions,
    featOptions,
    tableError,
}: {
    profile: SpeciesProfile;
    edit(patch: Partial<SpeciesProfile>): void;
    careerOptions: Option[];
    featOptions: Option[];
    tableError(table: 'careerTable' | 'randomTalents'): string | undefined;
}) {
    const t = useTranslations('wfrpCreation.editor');

    return (
        <>
            <TableRowsEditor
                title={t('careerTable')}
                idLabel={t('career')}
                rows={toRows(profile.careerTable, 'careerId')}
                options={careerOptions}
                error={tableError('careerTable')}
                onChange={(rows) =>
                    edit({
                        careerTable: rows.map((r) => ({
                            max: r.max,
                            careerId: r.id,
                        })),
                    })
                }
            />
            <TableRowsEditor
                title={t('randomTalents')}
                idLabel={t('feat')}
                rows={toRows(profile.randomTalents, 'featId')}
                options={featOptions}
                error={tableError('randomTalents')}
                onChange={(rows) =>
                    edit({
                        randomTalents: rows.map((r) => ({
                            max: r.max,
                            featId: r.id,
                        })),
                    })
                }
            />
            <AppearanceEditor
                value={profile.appearance}
                onChange={(appearance) => edit({ appearance })}
            />
        </>
    );
}

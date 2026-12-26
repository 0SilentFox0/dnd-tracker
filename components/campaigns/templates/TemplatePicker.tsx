'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { FileUp } from 'lucide-react';

import { ActionTile } from './picker/ActionTile';
import { TemplateSection } from './picker/TemplateSection';
import { TemplateTile } from './picker/TemplateTile';
import { TemplateTilesSkeleton } from './picker/TemplateTilesSkeleton';

import { ImportDialog } from '@/components/common/dialogs/ImportDialog';
import { BlankTome } from '@/components/common/illustrations';
import { HudButton } from '@/components/hud';
import { HudSection } from '@/components/hud/form';
import { HudChipTabs, HudPill } from '@/components/hud/page';
import { useBundleFilePicker, useTemplates } from '@/lib/hooks/campaigns';
import {
    buildOfficialTiles,
    buildOwnTiles,
    contentLocalesOf,
    defaultContentLocale,
    type TemplateTileModel,
} from '@/lib/utils/campaigns/template-tiles';
import type { TemplateContentLocale } from '@/lib/utils/templates/manifest';
import type { TemplateSelection } from '@/types/campaign/campaigns';

interface TemplatePickerProps {
    value: TemplateSelection;
    onChange: (selection: TemplateSelection) => void;
}

// Import from file is hidden for now.
const SHOW_IMPORT = false;

const TABS = ['official', 'community'] as const;

export function TemplatePicker({ value, onChange }: TemplatePickerProps) {
    const t = useTranslations('campaigns.templatePicker');

    const uiLocale = useLocale();

    const { data, isLoading } = useTemplates();

    const [importOpen, setImportOpen] = useState(false);

    const [tab, setTab] = useState<(typeof TABS)[number]>('official');

    const picker = useBundleFilePicker((file) => {
        onChange({ file });
        setImportOpen(false);
    });

    const official = data?.official ?? [];

    const mine = data?.mine ?? [];

    const selected = value.file
        ? undefined
        : [...official, ...mine].find((tpl) => tpl.id === value.templateId);

    const contentLocales = selected ? contentLocalesOf(selected) : [];

    const contentLocale =
        value.contentLocale ?? defaultContentLocale(contentLocales, uiLocale);

    // Resolve an externally supplied selection too, so the visible default is also submitted.
    useEffect(() => {
        if (
            selected &&
            contentLocales.length > 0 &&
            value.contentLocale === undefined
        )
            onChange({
                templateId: selected.id,
                contentLocale: contentLocale as TemplateContentLocale,
            });
    }, [
        selected,
        contentLocales.length,
        value.contentLocale,
        contentLocale,
        onChange,
    ]);

    const selectedId = value.file ? null : value.templateId;

    const noneSelected = !value.file && value.templateId === null;

    const ctx = { selectedId, contentLocale: value.contentLocale, uiLocale };

    const select = ({ card, languages }: TemplateTileModel) =>
        onChange(
            languages.find((l) => l.active)?.selection ?? {
                templateId: card.id,
            }
        );

    const renderTile = (tile: TemplateTileModel) => (
        <TemplateTile
            key={tile.key}
            tile={tile}
            actions={{ onSelect: () => select(tile), onLanguage: onChange }}
        />
    );

    const ownTiles = buildOwnTiles(mine, selectedId);

    return (
        <>
            <HudSection title={t('section')}>
                <div className="space-y-6">
                    <p className="text-sm text-hud-muted">{t('intro')}</p>
                    <HudChipTabs
                        ariaLabel={t('section')}
                        items={TABS.map((key) => ({
                            key,
                            label: t(`tabs.${key}`),
                            active: tab === key,
                            onSelect: () => setTab(key),
                        }))}
                    />
                    {tab === 'official' ? (
                        <div className="space-y-2">
                            <p className="text-sm text-hud-muted">
                                {t('officialHint')}
                            </p>
                            {isLoading ? (
                                <TemplateTilesSkeleton />
                            ) : (
                                <div className="grid gap-3 md:grid-cols-2">
                                    {buildOfficialTiles(official, ctx).map(
                                        renderTile
                                    )}
                                    <ActionTile
                                        icon={
                                            <BlankTome className="h-20 w-auto" />
                                        }
                                        title={t('none')}
                                        description={t('noneHint')}
                                        selected={noneSelected}
                                        onSelect={() =>
                                            onChange({ templateId: null })
                                        }
                                    />
                                    {SHOW_IMPORT && (
                                        <ActionTile
                                            icon={
                                                <FileUp
                                                    className="size-10"
                                                    aria-hidden
                                                />
                                            }
                                            title={
                                                value.file
                                                    ? t('file', {
                                                          name: value.file.name,
                                                      })
                                                    : t('importFile')
                                            }
                                            description={t('importDescription')}
                                            selected={!!value.file}
                                            onSelect={() => setImportOpen(true)}
                                        />
                                    )}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {isLoading ? (
                                <TemplateTilesSkeleton count={2} />
                            ) : (
                                ownTiles.length > 0 && (
                                    <TemplateSection title={t('mine')}>
                                        <div className="grid gap-3 md:grid-cols-2">
                                            {ownTiles.map(renderTile)}
                                        </div>
                                    </TemplateSection>
                                )
                            )}
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-hud-edge p-4 text-sm text-hud-muted">
                                <span>{t('communityHint')}</span>
                                <HudPill tone="meta">{t('soon')}</HudPill>
                            </div>
                        </div>
                    )}
                    {selected?.credits && (
                        <p className="line-clamp-2 text-xs leading-4 text-hud-muted/80">
                            {selected.credits}
                        </p>
                    )}
                    {value.file && (
                        <p className="text-xs text-hud-muted">
                            {t('entities', { count: value.file.entities })} ·{' '}
                            <HudButton
                                type="button"
                                className="underline"
                                onClick={() => setImportOpen(true)}
                            >
                                {t('pickAnother')}
                            </HudButton>
                        </p>
                    )}
                </div>
            </HudSection>
            <ImportDialog
                accept=".json"
                labels={{
                    title: t('importFile'),
                    description: t('importDescription'),
                }}
                importHook={picker}
                control={{
                    hideTrigger: true,
                    open: importOpen,
                    onOpenChange: setImportOpen,
                }}
            />
        </>
    );
}

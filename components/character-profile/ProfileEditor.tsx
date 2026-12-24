'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { CombatEditTab } from './profile-editor/CombatEditTab';
import { ItemsEditTab } from './profile-editor/ItemsEditTab';
import { MagicEditTab } from './profile-editor/MagicEditTab';
import { PathEditTab } from './profile-editor/PathEditTab';
import { StoryEditTab } from './profile-editor/StoryEditTab';
import { SheetIdentityPanel } from './sheet/SheetIdentityPanel';
import { BasicEditTab } from './tabs/BasicEditTab';
import { type ProfileTabId, ProfileTabs } from './tabs/ProfileTabs';
import { IdentityDraftProvider } from './IdentityDraft';
import { useProfile } from './ProfileContext';

import { FormAlert, LoadingState } from '@/components/common/states';
import { HudFormMenu } from '@/components/hud';
import { systemUiOf } from '@/components/systems';
import { useNoClassMode } from '@/components/systems/compose';
import { Button } from '@/components/ui/button';
import { useProfileEditor } from '@/lib/hooks/characters';
import { useCampaignSystem } from '@/lib/hooks/systems';

export function ProfileEditor({ onDone }: { onDone: () => void }) {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('characterProfile');

    const tc = useTranslations('common.tabs');

    const tca = useTranslations('common.actions');

    const [tab, setTab] = useState<ProfileTabId>('basic');

    const { def: system, system: current } = useCampaignSystem(
        campaignId,
        sheet.system
    );

    const Ui = systemUiOf(current.key, current.modules);

    const useClassMode = Ui.hero?.useClassMode ?? useNoClassMode;

    const classMode = useClassMode(campaignId);

    const state = useProfileEditor({
        campaignId,
        characterId,
        classMode,
        hasChoices: !!sheet.choices,
        onDone,
    });

    const { editor, remove, classLevelUp, showChoices } = state;

    if (!editor.ready)
        return <LoadingState variant="form" label={t('editor.loading')} />;

    const { form } = editor;

    const tabs = [
        {
            id: 'basic' as const,
            label: tc('basic'),
            content: <BasicEditTab editor={editor} classMode={classMode} />,
        },
        {
            id: 'combat' as const,
            label: t('tabs.combat'),
            content: (
                <CombatEditTab
                    state={state}
                    ui={Ui}
                    campaignId={campaignId}
                    armorClass={sheet.armorClass}
                />
            ),
        },
        ...(Ui.hideProgression
            ? []
            : [
                  {
                      id: 'skills' as const,
                      label: t('tabs.path'),
                      content: (
                          <PathEditTab state={state} campaignId={campaignId} />
                      ),
                  },
              ]),
        ...(sheet.viewer.isDM && Ui.AdvancementEditor
            ? [
                  {
                      id: 'advancement' as const,
                      label: t('tabs.advancement'),
                      content: (
                          <Ui.AdvancementEditor
                              bindings={form}
                              campaignId={campaignId}
                          />
                      ),
                  },
              ]
            : []),
        ...(showChoices && Ui.hero?.ChoicesSection
            ? [
                  {
                      id: 'choices' as const,
                      label: tc('choices'),
                      content: (
                          <Ui.hero.ChoicesSection
                              formData={form.formData}
                              onSaved={editor.dmActions.applyClassLevelUp}
                          />
                      ),
                  },
              ]
            : []),
        ...(system.spells
            ? [
                  {
                      id: 'magic' as const,
                      label: t('tabs.magic'),
                      content: <MagicEditTab state={state} ui={Ui} />,
                  },
              ]
            : []),
        ...(system.inventory
            ? [
                  {
                      id: 'items' as const,
                      label: t('tabs.things'),
                      content: (
                          <ItemsEditTab
                              state={state}
                              ui={Ui}
                              campaignId={campaignId}
                              characterId={characterId}
                          />
                      ),
                  },
              ]
            : []),
        {
            id: 'story' as const,
            label: t('tabs.story'),
            content: <StoryEditTab state={state} />,
        },
    ];

    return (
        <form
            id="profile-edit"
            className="hud-form"
            onSubmit={form.actions.handleSubmit}
        >
            <IdentityDraftProvider value={form.formData.basicInfo}>
                <div className="sheet-root mx-auto w-full">
                    <SheetIdentityPanel
                        onPortraitChange={(value) =>
                            form.basicInfo.set('avatar', value)
                        }
                        badge={
                            Ui.hero?.LevelUp && (
                                <Ui.hero.LevelUp
                                    level={form.formData.basicInfo.level}
                                    maxLevel={sheet.maxLevel}
                                    onLevelUp={() =>
                                        void editor.dmActions.levelUp()
                                    }
                                    target={classLevelUp}
                                />
                            )
                        }
                        actions={
                            <>
                                <HudFormMenu
                                    items={[
                                        {
                                            label: t('basic.delete'),
                                            tone: 'danger',
                                            onSelect: () => void remove(),
                                        },
                                    ]}
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={onDone}
                                >
                                    {tca('cancel')}
                                </Button>
                                <Button
                                    type="submit"
                                    form="profile-edit"
                                    disabled={
                                        form.status.isLoading ||
                                        editor.options.membersLoading
                                    }
                                >
                                    {form.status.isLoading
                                        ? t('editor.saving')
                                        : tca('save')}
                                </Button>
                            </>
                        }
                        body={
                            <>
                                {form.status.error && (
                                    <FormAlert className="mx-4">
                                        {form.status.error}
                                    </FormAlert>
                                )}
                                <ProfileTabs
                                    variant="sheet"
                                    value={tab}
                                    onValueChange={setTab}
                                    tabs={tabs}
                                />
                            </>
                        }
                    />
                </div>
            </IdentityDraftProvider>
        </form>
    );
}

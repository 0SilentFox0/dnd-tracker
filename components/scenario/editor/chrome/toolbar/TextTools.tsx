'use client';

import { useTranslations } from 'next-intl';
import {
    Bold,
    Heading3,
    Italic,
    List,
    Megaphone,
    MessageSquareQuote,
    VenetianMask,
} from 'lucide-react';

import {
    toggleReadAloud,
    toggleSay,
    toggleSecret,
} from '../../rich-text/block-commands';
import { ToolSeparator } from './ToolSeparator';
import type { Toolbar } from './useToolbar';

import { HudToolTile } from '@/components/hud';
import { EDITOR_HOTKEYS, SAY_HOTKEY_MAC } from '@/lib/constants/editor-hotkeys';

type Props = { toolbar: Toolbar };

export function TextTools({ toolbar: { state, off, run, hotkey } }: Props) {
    const t = useTranslations('scenario.toolbar');

    return (
        <>
            <HudToolTile
                variant="compact"
                label={{ name: t('bold'), hotkey: hotkey('Mod-b') }}
                icon={Bold}
                state={{ active: !!state?.bold, disabled: off }}
                onClick={() => run((e) => e.chain().focus().toggleBold().run())}
            />
            <HudToolTile
                variant="compact"
                label={{ name: t('italic'), hotkey: hotkey('Mod-i') }}
                icon={Italic}
                state={{ active: !!state?.italic, disabled: off }}
                onClick={() =>
                    run((e) => e.chain().focus().toggleItalic().run())
                }
            />
            <ToolSeparator />
            <HudToolTile
                variant="compact"
                label={{ name: t('subheading'), hotkey: hotkey('Mod-Alt-3') }}
                icon={Heading3}
                state={{ active: !!state?.h3, disabled: off }}
                onClick={() =>
                    run((e) =>
                        e.chain().focus().toggleHeading({ level: 3 }).run()
                    )
                }
            />
            <HudToolTile
                variant="compact"
                label={{ name: t('list'), hotkey: hotkey('Mod-Shift-8') }}
                icon={List}
                state={{ active: !!state?.list, disabled: off }}
                onClick={() =>
                    run((e) => e.chain().focus().toggleBulletList().run())
                }
            />
            <ToolSeparator />
            <HudToolTile
                variant="compact"
                label={{
                    name: t('secret'),
                    hotkey: hotkey(EDITOR_HOTKEYS.secret),
                }}
                icon={VenetianMask}
                state={{ active: !!state?.secret, disabled: off }}
                onClick={() => run(toggleSecret)}
            />
        </>
    );
}

export function SpeechTools({
    toolbar: { state, off, run, hotkey, mac },
}: Props) {
    const t = useTranslations('scenario.toolbar');

    const tHints = useTranslations('scenarioDesk.tools');

    return (
        <>
            <HudToolTile
                variant="compact"
                label={{
                    name: t('readAloud'),
                    hint: tHints('readAloud'),
                    hotkey: hotkey(EDITOR_HOTKEYS.readAloud),
                }}
                icon={Megaphone}
                state={{ active: !!state?.read, disabled: off }}
                onClick={() => run(toggleReadAloud)}
            />
            <HudToolTile
                variant="compact"
                label={{
                    name: t('say'),
                    hint: tHints('say'),
                    hotkey: hotkey(mac ? SAY_HOTKEY_MAC : EDITOR_HOTKEYS.say),
                }}
                icon={MessageSquareQuote}
                state={{ active: !!state?.say, disabled: off }}
                onClick={() => run(toggleSay)}
            />
        </>
    );
}

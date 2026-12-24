'use client';

import { useTranslations } from 'next-intl';
import { AtSign, Contact, Table } from 'lucide-react';

import { ToolSeparator } from './ToolSeparator';
import type { Toolbar } from './useToolbar';

import { HudToolTile } from '@/components/hud';
import type { GameIconProps } from '@/components/hud/icons/battle/game/types';

const GreenToken = (props: GameIconProps) => (
    <span aria-hidden={props['aria-hidden']} className="g" />
);

const RedToken = (props: GameIconProps) => (
    <span aria-hidden={props['aria-hidden']} className="r" />
);

export function InsertTools({
    toolbar: { state, off, run },
    onAcquaintance,
}: {
    toolbar: Toolbar;
    onAcquaintance?: () => void;
}) {
    const t = useTranslations('scenario.toolbar');

    const tHints = useTranslations('scenarioDesk.tools');

    const insertToken = (color: 'green' | 'red') =>
        run((e) =>
            e
                .chain()
                .focus()
                .insertContent({ type: 'token', attrs: { color } })
                .run()
        );

    return (
        <>
            <HudToolTile
                variant="compact"
                label={{ name: t('greenToken') }}
                icon={GreenToken}
                state={{ disabled: off }}
                onClick={() => insertToken('green')}
            />
            <HudToolTile
                variant="compact"
                label={{ name: t('redToken') }}
                icon={RedToken}
                state={{ disabled: off }}
                onClick={() => insertToken('red')}
            />
            <ToolSeparator />
            <HudToolTile
                variant="compact"
                label={{ name: t('table') }}
                icon={Table}
                state={{ disabled: off }}
                onClick={() =>
                    run((e) =>
                        e
                            .chain()
                            .focus()
                            .insertTable({
                                rows: 3,
                                cols: 2,
                                withHeaderRow: false,
                            })
                            .run()
                    )
                }
            />
            <HudToolTile
                variant="compact"
                label={{ name: t('mention'), hotkey: '@' }}
                icon={AtSign}
                state={{ disabled: off }}
                onClick={() =>
                    run((e) => e.chain().focus().insertContent('@').run())
                }
            />
            <HudToolTile
                variant="compact"
                label={{
                    name: t('acquaintance'),
                    hint: tHints('acquaintance'),
                }}
                icon={Contact}
                state={{
                    active: !!state?.acquaintance,
                    disabled: off || !onAcquaintance,
                }}
                onClick={() => onAcquaintance?.()}
            />
        </>
    );
}

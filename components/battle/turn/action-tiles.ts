import type { ReactNode } from 'react';
import type { useTranslations } from 'next-intl';

import type { ActionIconKey } from '@/components/hud/icons/battle';
import type { usePlayerTurn } from '@/lib/hooks/battle';
import type { TileCosts } from '@/lib/utils/battle/view/dock/tile-economy';
import type { LogLine } from '@/types/text';

type Turn = ReturnType<typeof usePlayerTurn>;

/** What the tiles read of a turn: the rules screen's preview builds just this */
export interface TurnModel {
    status: Pick<
        Turn['status'],
        | 'actionUsed'
        | 'attackLeft'
        | 'bonusAvailable'
        | 'bonusSpellReady'
        | 'skipped'
        | 'tiles'
    >;
    strikeAndReturn: Pick<Turn['strikeAndReturn'], 'available' | 'run'>;
    gateResult: Turn['gateResult'];
    phase: Turn['phase'];
    actions: Pick<Turn['actions'], 'endTurn'>;
}

export interface ActionGridModel {
    turn: TurnModel;
    channelLabel?: ReactNode;
    gateLabel?: ReactNode;
    pending: boolean;
    available: {
        channel?: boolean;
        magic: boolean;
        magicTile?: boolean;
        bonus: boolean;
        bonusTile?: boolean;
        ability?: boolean;
        /** a free ability can still be used, whatever is spent */
        freeAbility?: boolean;
        freeBonus?: boolean;
        core?: boolean;
        gear?: boolean;
        endTurn?: boolean;
    };
    actions: {
        channel?(): void;
        attack(): void;
        attackWizard?(): void;
        magic(): void;
        bonus(): void;
        ability?(): void;
        core?(): void;
        gear?(): void;
        strikeAndReturn?(): void;
    };
}

export interface ActionTile {
    id: string;
    icon: ActionIconKey;
    label: ReactNode;
    shown: boolean;
    used: boolean;
    price?: LogLine;
    /** why the tile is off */
    reason?: LogLine;
    primary?: boolean;
    run?: () => void;
    alt?: () => void;
}

/** Tiles in the order of their hotkeys */
export function actionTiles(
    { turn, pending, available, actions, ...labels }: ActionGridModel,
    t: ReturnType<typeof useTranslations<'battle.actions'>>
): ActionTile[] {
    const { status, strikeAndReturn } = turn;

    const blocked = status.skipped || pending;

    const tiles: ActionTile[] = [
        {
            id: 'attack',
            icon: 'attack',
            label: t('attack'),
            shown: true,
            used: (status.actionUsed && !status.attackLeft) || blocked,
            primary: true,
            run: actions.attack,
            alt: actions.attackWizard,
        },
        {
            id: 'magic',
            icon: 'magic',
            label: t('magic'),
            shown: available.magicTile !== false,
            used:
                (status.actionUsed && !status.bonusSpellReady) ||
                !available.magic ||
                blocked,
            run: actions.magic,
        },
        {
            id: 'channel',
            icon: 'channel',
            label: labels.channelLabel,
            shown: !!available.channel && !!labels.channelLabel,
            used: status.actionUsed || blocked,
            run: actions.channel,
        },
        {
            id: 'ability',
            icon: 'ability',
            label: t('ability'),
            shown: !!available.ability,
            used: (status.actionUsed && !available.freeAbility) || blocked,
            run: actions.ability,
        },
        {
            id: 'core',
            icon: 'core',
            label: t('core'),
            shown: !!available.core,
            used: blocked,
            run: actions.core,
        },
        {
            id: 'gate',
            icon: 'gate',
            label: labels.gateLabel,
            shown: !!turn.gateResult && !!labels.gateLabel,
            used: true,
        },
        {
            id: 'bonus',
            icon: 'bonus',
            label: t('bonus'),
            shown: available.bonusTile !== false,
            used:
                (!(status.bonusAvailable && available.bonus) &&
                    !available.freeBonus) ||
                blocked,
            run: actions.bonus,
        },
        {
            id: 'gear',
            icon: 'gear',
            label: t('gear'),
            shown: !!available.gear,
            used: !status.bonusAvailable || blocked,
            run: actions.gear,
        },
        {
            id: 'strikeAndReturn',
            icon: 'strikeAndReturn',
            label: t('strikeAndReturn'),
            shown: strikeAndReturn.available,
            used: pending,
            run: actions.strikeAndReturn ?? strikeAndReturn.run,
        },
    ];

    const shown = tiles.filter((tile) => tile.shown);

    const costs = status.tiles;

    return costs
        ? shown.map((tile) => withCost(tile, costs, blocked, available))
        : shown;
}

/** With action budgets each tile asks for its own price */
function withCost(
    tile: ActionTile,
    costs: TileCosts,
    blocked: boolean,
    available: ActionGridModel['available']
): ActionTile {
    if (!(tile.id in costs)) return tile;

    const { blocked: short, price, reason } = costs[tile.id as keyof TileCosts];

    const noMagic = tile.id === 'magic' && !available.magic;

    return {
        ...tile,
        used: short || noMagic || blocked,
        price,
        reason: short ? reason : undefined,
    };
}

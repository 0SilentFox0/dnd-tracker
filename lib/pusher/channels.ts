/** Free of `pusher`/`pusher-js` imports, so both server components and `"use client"` code can import it. */

export const battleChannelName = (battleId: string): string =>
    `private-battle-${battleId}`;

export const userChannelName = (userId: string): string =>
    `private-user-${userId}`;

export const BATTLE_CHANNEL_PREFIX = 'private-battle-';
export const BATTLE_DM_CHANNEL_PREFIX = 'private-battle-dm-';

/** Full delta for the DM only: the public channel carries a log redacted for players. */
export const battleDmChannelName = (battleId: string): string =>
    `${BATTLE_DM_CHANNEL_PREFIX}${battleId}`;
export const USER_CHANNEL_PREFIX = 'private-user-';

export const NOTIFY_CHANNEL_PREFIX = 'private-notify-';

export const notifyChannelName = (userId: string): string =>
    `${NOTIFY_CHANNEL_PREFIX}${userId}`;

export const NOTIFICATIONS_CHANGED_EVENT = 'notifications-changed';

/** Signal only, on the notify channel: the assistant waits for a confirmation. */
export const ASSISTANT_INTENTS_EVENT = 'assistant-intents-changed';

export const GAME_CLOCK_EVENT = 'game-clock';

export const SESSION_CHANGED_EVENT = 'session-changed';

export const PUSHER_AUTH_ENDPOINT = '/api/pusher/auth';

export const PUSHER_USER_AUTH_ENDPOINT = '/api/pusher/user-auth';

/** Separate from battle-delta: music does not bump the battle version. */
export const BATTLE_AUDIO_EVENT = 'battle-audio';

/** The campaign's battle layout, sent to every unfinished battle; no version bump. */
export const BATTLE_UI_EVENT = 'battle-ui';

export const SHOW_CHANNEL_PREFIX = 'private-show-';

export const showChannelName = (campaignId: string): string =>
    `${SHOW_CHANNEL_PREFIX}${campaignId}`;

/** Full show state, a live delta (`baseSeq` + `delta`) or a signal only. */
export const SHOW_STATE_EVENT = 'show-state';

/** DM-only transient ink and strikes: never stored. */
export const SHOW_EPHEMERAL_EVENT = 'show-ephemeral';

/** Signal only ("world changed"): clients refetch through their own filtered view. */
export const WORLD_CHANGED_EVENT = 'world-changed';

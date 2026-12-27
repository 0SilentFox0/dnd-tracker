const MAGIC_PREFIX = 'pool:magic:';

export const MANA_KEY = `${MAGIC_PREFIX}mana`;

export const spellUseKey = (spellId: string) => `${MAGIC_PREFIX}use:${spellId}`;

export const copyKey = (level: number, spellId: string) =>
    `${MAGIC_PREFIX}copy:${level}:${spellId}`;

export const isMagicPool = (key: string): boolean =>
    key.startsWith(MAGIC_PREFIX);

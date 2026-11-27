# 8.9 Центр сповіщень (дзвоник) — design

**Що.** Дзвоник у шапці замість подарунка «Що нового». Відкриває панель (`ResponsiveDialog`/поповер) з трьома блоками: (1) «Зараз» — живі бої/покази, де я учасник і де мене ще немає; (2) «Події» — `player_notifications` з усіх моїх кампаній; (3) рядок «Що нового: N», що відкриває нинішній діалог «Що нового». Лічильник на дзвонику = непрочитані події + непереглянуті «Що нового» (живі сесії не рахуються — для них є пігулки в шапці, у дзвонику лише крапка-акцент). Запрошень немає (рішення власника).

**Дані.** Нових таблиць/міграцій немає.
- Події — наявна `player_notifications` (типи level/item/spell/acquaintance, `readAt`, 30 днів, ліміт 50). Пишуть ті самі серверні писачі; ДМ подій не отримує (так задумано) — у ДМ дзвоник показує лише «Зараз» і «Що нового».
- Живі сесії — виводяться з фактів: наявний `useActiveSessions` (опитування 120 с, той самий запит, що й у `JoinBattleButton`/`WatchShowButton`, — додаткового egress нема).
- «Що нового» — наявні `useWhatsNew` / прапорець `whats-new`.

**API.** `GET /api/notifications` — мої сповіщення з усіх кампаній (≤50, нові першими, `campaignId` + назва кампанії, `href`); `POST /api/notifications/read` `{ ids?: string[], all?: true }` — позначити прочитаними (лише свої рядки, `where userId`). Логіку взяти з наявних per-campaign handler-ів (спільний store, не копія). Клієнт `lib/api/notifications.ts`, хуки `useMyNotifications`/`useMarkMyRead` у `lib/hooks/notifications`, ключ `notificationKeys.mine()`.

**Live.** Pusher `private-notify-<userId>` / `notifications-changed` — підписка рівно в одному місці на весь застосунок (а не в `NotificationsHost` кампанії): інвалідовує префікс `notificationKeys.all` (і mine, і per-campaign). Без Pusher — опитування 60 с, як зараз. Тости `NotificationsHost` лишаються як є.

**UI.** `NotificationBell` (`components/notifications/`) на `HudIconButton` (Bell з lucide, `aria-label`, бейдж як у `WhatsNewButton`), у `HeaderActions` на місці `WhatsNewButton` (ті самі умови `mode`/`sessionUser`). Рядок події: іконка типу, текст (ключі `notifications.*`, як у тостів), назва кампанії, відносний час; клік → позначити прочитаним + перейти за `href`. Кнопка «Позначити все прочитаним». Порожній стан. `WhatsNewButton` розділити на керований `WhatsNewDialog` (відкривається з дзвоника); `markSeen` — як зараз, при відкритті діалогу.

**Reuse.** `player_notifications` + `notify.ts`, `useNotificationsSync`, `useActiveSessions` + `pickJoinBattle`/`pickWatchShow`, `useWhatsNew`, `HudIconButton`, `ResponsiveDialog`, тексти тостів.

**Тести.** Route: свої рядки з кількох кампаній, чужі не видно, ліміт; read: `ids` лише свої, `all`. Хук/компонент: лічильник = непрочитані + whats-new; рядок живої сесії; клік позначає прочитаним; порожній стан; ДМ без подій. Синк монтується один раз.

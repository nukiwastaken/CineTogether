# Архив — Аудит и план миграции

> Исторический документ. Команды, версии и результаты ниже относятся к прежнему этапу. Для работы с текущей версией см. [сборку клиента](../README.md) и [настройку PocketBase и приглашений](../server/deploy/README.md).

Источник: GitLab nukiwastaken/cinetogether, main b762ee9. Аудит выполнен до изменения приложения.

## Исходная архитектура
Next.js App Router 16, React 19, TypeScript, Tailwind 4/PostCSS, npm. Клиентские экраны и Context/reducer; SSR используется для оболочки, next/font и API routes. Зависимости: next, react, react-dom, lucide-react; freekeys объявлен, но не используется. Dev: TypeScript, типы React/Node, Tailwind/PostCSS. Присутствует npm lock.

## Полный перечень переносимых сценариев
- `/`: поиск, полки вишлиста/просмотренного/высоких общих оценок/долго ожидающих; выбор фильма на вечер, сброс, random и together с анимацией.
- `/search`: multi/movie/tv, популярное/discover, название, год, жанр, сброс фильтров, debounce, пагинация, состояния загрузки/ошибок/пустых результатов.
- `/wishlist`: поиск внутри библиотеки, статусы want/later/favorite, сортировки по дате/рейтингу/названию, сетка/список.
- `/watched`: история, даты, две оценки, среднее, редактирование заметок и даты.
- `/collections`, `/collections/:id`: создание с описанием, подбор фильмов через API, изменение состава, удаление с подтверждением.
- `/movie/:id`: метаданные, постер/фон, описание, рейтинг, рекомендации, статусы, любимое, две оценки, заметки, коллекции, ссылка «Смотреть».
- `/login`, `/register`, `/forgot`: существующие локальные сценарии, создание/присоединение по CINE-2048, смена имени/профиля, выход. Это демонстрационная локальная авторизация, не сетевой аккаунт; письмо не отправляется и пароли не хранятся уже в оригинале.
- Общие: Shell/header/mobile nav/footer, светлая/тёмная темы, профиль, восстановление примеров, приглашение/clipboard; модальные rate/status/random/together/invite/edit-watched/create-collection/fill-collection; toast, Escape, overlay, переходы, reduced motion.
- Компоненты: auth-frame, poster, scores/CoupleScores, movie-card (grid/list/actions), ui (Page, Boot, кнопки, поля, рейтинги, аватары, EmptyState).
- Бизнес-логика: store reducer, format (даты/средние/склонения), title-id (23 старых ID), catalog (Kinopoisk → kinokino).

## API и данные
`lib/tmdb.ts`: genres movie/tv, discover movie/tv, search movie/tv/multi, details movie/tv, recommendations, external_ids. Параметры ru-RU/include_adult=false, сортировка popularity.desc, ограничения страниц 500, batch 80 с 6 workers, TTL detail/genres 6 часов. Movie сохраняет id/title/original/year/country/runtime/genres/rating/kind/overview/poster/tone. Cast и backdrop API в оригинале не запрашиваются; фон страницы строится из poster.
`lib/kinopoisk.ts`: TMDB external_ids → Wikidata EntityData claims P2603 → kinokino.vip, TTL 24 часа. Четыре Next GET API: search, titles, title/:id, watch/:id.
`store.tsx`: localStorage cinetogether.v1, cinetogether.theme; миграция legacy ID/имён. Данные: v/authed/names/active/theme/tonightId/entries/collections. IndexedDB, загрузок, файлов, service worker, notifications, OAuth, платежей и отдельной БД нет. Первый запуск исходника заполняется демонстрационной библиотекой; функция возврата примеров сохраняется.

## Browser зависимости
Next Link/navigation/forms требуют адаптера для локальных маршрутов; Next API и process.env на клиент не переносим. next/font заменяется локально упакованными теми же шрифтами. localStorage изолирован по origin: данные браузера автоматически недоступны WKWebView, нужен JSON import/export. Clipboard заменяется официальным плагином. Внешние ссылки открываются через native opener, без навигации WebView. DOM focus/timers/media queries/images/animation работают в WKWebView. AbortController должен предотвращать устаревшие результаты IPC. Устойчивость сохранения не должна зависеть от unload/таймера.

## Обнаруженные ограничения/риски
В tracked .env.local обнаружен ключ: не использовать/не копировать; удалить из текущего дерева, владельцу отозвать опубликованный ключ. Изменение HEAD не удаляет секрет из истории. Оригинал не содержит сетевой совместной библиотеки/настоящих аккаунтов: миграция не может заявлять такую возможность. Версии npm необходимо проверить на доступность в registry. На машине есть arm64 macOS/CLT/Node 24, Rust отсутствует.

## План
1. Добавить desktop entry Vite + маршрутизацию, переиспользуя все исходные экраны; сохранить Next web build.
2. Rust: ограниченный TMDB transport, Keychain CRUD/test, таймауты/статусы/кэш, Wikidata; IPC adapter сохраняет существующие структуры и параметры.
3. Файловое хранилище app data с атомарной записью/backup/валидацией, перенос legacy localStorage и native JSON import/export/reset.
4. Settings → API → TMDB, первый запуск без блокировки, сохранение/тест/удаление без возврата секрета, обновление каталога после смены ключа.
5. macOS native меню/shortcuts/context menu/window state/reopen/title/fullscreen; минимальные capabilities/CSP, packaged fonts/assets/icon.
6. Typecheck/frontend production build, Rust tests/check/release, .app/DMG, запуск и доступные UI-сценарии. Реальные TMDB/Keychain проверки с пользовательским ключом возможны только при его вводе пользователем; не использовать опубликованный ключ.
7. Документация команд, миграции, подписи/notarization, честная матрица проверок.

## Уточнение пользователя
Весь runtime и пользовательские данные локальны. Не добавлять сервер аккаунтов или синхронизацию. Внешний интернет используется только для каталога/изображений и ссылок. Локальные профили не являются защищёнными аккаунтами. Новый desktop стартует с пустой библиотекой, примеры доступны явным действием.

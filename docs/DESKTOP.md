> Архив до перехода на PocketBase. Для текущей версии используйте [инструкцию Windows](windows.md).

# CineTogether для macOS

CineTogether 0.1.0 (`com.cinetogether.desktop`) — кинобиблиотека для одного или двух человек с синхронизацией через Firebase. Mac-приложение состоит из Tauri 2/Rust и WKWebView с упакованными Vite/React/TypeScript/Tailwind и шрифтами. Next.js остаётся способом запускать исходную веб-версию, но не входит в runtime `.app`. Node.js, PostgreSQL, SMTP, Docker и локальный веб-сервер для установленного приложения не нужны.

## Установка и TMDB
1. Откройте DMG и перетащите CineTogether в Applications. Первый публичный DMG подписан ad hoc. Подпись Developer ID и нотариализация Apple для него не настроены.
2. Для поиска и новых метаданных войдите на [TMDB](https://www.themoviedb.org/settings/api) и запросите личный API Key (v3) или API Read Access Token.
3. Откройте **CineTogether → Settings** (`⌘,`), раздел **API → TMDB**, вставьте ключ и нажмите **Проверить соединение**, затем **Сохранить**. Можно проверить уже сохранённый ключ без повторного ввода. Для замены введите новый ключ; кнопка **Удалить ключ** удаляет запись из Keychain. Показать можно только текст в поле до сохранения.
4. Ключ хранится в Связке ключей macOS, сервис `com.cinetogether.desktop.tmdb`. Он не возвращается в интерфейс и не включается в копии библиотеки. Только Rust выполняет аутентифицированные HTTPS-запросы к TMDB; доступные пути и параметры ограничены. TMDB получает ваши поисковые запросы; TMDB CDN отдаёт постеры, Wikidata сопоставляет внешние ID, Kinobox загружается отдельно только при открытии плеера. Эти сервисы требуют интернет и могут быть недоступны независимо от приложения. macOS может запросить доступ к существующей записи после замены ad-hoc сборки: её подпись меняется. Если доступ отклонён, приложение сообщит об ошибке; для стабильного распространения используйте подпись Developer ID.

This product uses the TMDB API but is not endorsed or certified by TMDB. [TMDB API FAQ и условия атрибуции](https://developer.themoviedb.org/docs/faq): для коммерческого использования свяжитесь с TMDB. Уже опубликованный в старых коммитах ключ **не используйте**: отзовите его. История Git не переписывалась.

## Данные
Локальная библиотека и профили до подключения Firebase: `~/Library/Application Support/com.cinetogether.desktop/library.json` (атомарная запись, предыдущая копия `library.json.backup`). Кэш метаданных: `~/Library/Caches/com.cinetogether.desktop`; он не содержит ключа и может быть очищен без удаления пользовательских данных. Уже полученные и закэшированные метаданные доступны локально; постеры и не закэшированные карточки могут быть недоступны офлайн.

В меню **File** можно экспортировать JSON, импортировать с заменой или объединить копию с сохранением существующих записей. Из исходной веб-версии сохраните значение `cinetogether.v1` из Local Storage в JSON-файл, затем импортируйте его в приложение. Также поддерживается JSON-копия библиотеки из `codex/deploy-security`; то, что не попало в копию (серверные аккаунты, их пароли и оценки, отсутствующие в экспорте), восстановить из неё невозможно. Экспорт содержит локальные пользовательские данные, храните его приватно. Окно и его геометрию запоминает официальный плагин Tauri.

## Сборка
Нужны macOS, Xcode Command Line Tools, Node.js 24 и актуальный стабильный Rust с `cargo` в PATH.

```sh
npm ci
npm run desktop:dev                  # только разработка использует Vite dev server
npm run typecheck
npm run desktop:frontend:build
npm run verify:bundle
cargo test --locked --manifest-path src-tauri/Cargo.toml
APPLE_SIGNING_IDENTITY=- npm run desktop:build  # .app и .dmg, локальная ad-hoc подпись
APPLE_SIGNING_IDENTITY=- npm run desktop:dmg    # только .dmg
npm run verify:bundle -- src-tauri/target/release/bundle/macos/CineTogether.app
```

Для Intel: `rustup target add x86_64-apple-darwin`, затем `npm run desktop:build -- --target x86_64-apple-darwin`. Для universal: `rustup target add aarch64-apple-darwin x86_64-apple-darwin`, затем `npm run desktop:universal`. Intel и universal не проверены на Intel Mac. Для публичного распространения задайте `APPLE_SIGNING_IDENTITY` с Developer ID Application и настройте Apple notarization через `APPLE_API_KEY`, `APPLE_API_ISSUER` и `APPLE_API_KEY_PATH` либо через `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`. Храните секреты подписи только в CI/Keychain. После сборки проверьте `codesign --verify --deep --strict`, `xcrun stapler validate` и `spctl --assess`.

## Семейная сборка со встроенным ключом TMDB

Сохраните действующий ключ TMDB одной строкой в `~/.cinetogether-tmdb-key`, вне папок синхронизации. Ограничьте доступ к файлу через `chmod 600 ~/.cinetogether-tmdb-key`. В сборку передаётся только путь к файлу, поэтому ключ не нужно вводить в командную строку.

```sh
CINETOGETHER_FAMILY_KEY_FILE="$HOME/.cinetogether-tmdb-key" \
  CARGO_TARGET_DIR="$HOME/CineTogether-Family/target" \
  APPLE_SIGNING_IDENTITY=- npm run desktop:build
```

Семейная версия использует встроенный ключ для каталога и проверки соединения. Баннер настройки и форма ввода ключа исключены из интерфейса. Для TMDB она не обращается к Keychain. Сменить встроенный ключ можно пересборкой. Ключ можно извлечь из машинного кода и файлов сборки, поэтому держите установщик и каталог семейной сборки приватными. Для обычной сборки запустите `npm run desktop:build` без указанных переменных.

## Возможности десктопной версии
Жанровые полки, профили с аватарами и избранным, встраиваемый плеер, отметки просмотра, выбор на вечер и резервные копии перенесены в Tauri. Для облачных аккаунтов используются Firebase Authentication и Firestore. Файлы и настройки подключения описаны в [README](../README.md#синхронизация-через-firebase).

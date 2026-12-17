# CineTogether для macOS

Версия 0.1.2 для Apple Silicon основана на CineTogetherWindows `3b22d18`. Откройте DMG, перенесите CineTogether в «Программы» и войдите по нику и паролю от версии Windows 0.1.2. Сессия сохраняется в Связке ключей macOS.

Клиент использует https://138.124.79.87 и серверный каталог TMDB. Для запросов PocketBase и потока событий WKWebView использует нативный HTTPS через Tauri. Для работы требуется подключение к сети.

На Apple Silicon с Xcode Command Line Tools, Rust и Node.js 24 выполните `npm ci`, затем `APPLE_SIGNING_IDENTITY=- npm run desktop:build`. Тестовые сборки с локальной подписью находятся в `src-tauri/target/release/bundle/{macos,dmg}`.

This product uses the TMDB API but is not endorsed or certified by TMDB.

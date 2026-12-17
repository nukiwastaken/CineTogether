# Проверка на Windows 10/11 x64

Нужны Node.js 24 или 26, npm, Rust stable MSVC, Visual Studio Build Tools с C++ x64 и Windows SDK, WebView2, PowerShell и 7-Zip для проверки установщиков. При ошибке link.exe открыть Developer PowerShell для VS x64. При первой сборке нужен доступ к npm, crates.io, WiX, NSIS и Microsoft.

Установщики 0.1.2 из каталога src-tauri/target/release/bundle и готовый EXE используют публичный HTTPS. Для сборки и проверок запускать из корня репозитория.

```powershell
npm ci
.\server\install.ps1
npm run pb:test
node --test scripts/account.test.mjs
npm run typecheck
npm run desktop:frontend:build
npm run build
cargo test --manifest-path src-tauri/Cargo.toml --locked -- --include-ignored
npm run desktop:build -- --bundles nsis,msi
npm run verify:bundle
.\scripts\check-windows.ps1 -LaunchOnly
```

- Автотесты используют свободные loopback-порты 18090–18093 и отдельные каталоги server/test-*. В них только одноразовые данные. Рабочая БД server/pb_data создаётся при запуске server/start.ps1. Никогда не загружать эти каталоги в Git. Проверка Credential Manager создаёт временную тестовую запись с отдельным именем.
- Для локальной разработки оставьте server/start.ps1 в отдельном терминале и выполните npm run desktop:dev. Установщики находятся в src-tauri/target/release/bundle/nsis и msi. Приложение однопроцессное. Второй независимый клиент можно открыть в веб-версии через npm run dev на http://localhost:3000. В браузере сессия живёт только в памяти вкладки.
- Для каталога требуется серверная переменная TMDB_READ_TOKEN в процессе PocketBase. Не задавать её в клиентской сборке. Изображения каталога идут с CDN напрямую. Перед распространением проверить отзыв ранее встроенного ключа. Параметры VPS приведены в [инструкции](../server/deploy/README.md).
- Открыть профили, проверить обрезку фото, поставить разные оценки одновременно. Остановить PB, дождаться сообщения о потере связи, проверить блокировку записи. Запустить тот же сервер и проверить перечитывание состояния. Перезапустить приложение и выбрать свой профиль. После выхода приложение должно снова требовать пароль.
- Полный scripts/check-windows.ps1 устанавливает и удаляет NSIS, запускать только в чистом профиле. Проверить MSI отдельно в тестовой Windows. Вариант -LaunchOnly запускает готовый EXE без установки. Не менять существующий профиль ради теста.

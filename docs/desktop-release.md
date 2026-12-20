# Черновик выпуска CineTogether

**Версия 0.1.3 пока не одобрена к публикации.** Контрольные установщики из [Desktop #6](https://github.com/nukiwastaken/CineTogether/actions/runs/50622254480) проверены. Перед публикацией Windows-пакетов выполните требования по [WiX, WebView2 Evergreen и плагину NSIS](../LICENSES/windows/INSTALLER-NOTICES.md). Артефакты Actions публичного репозитория могут скачать вошедшие в GitHub пользователи с правом чтения. Запускайте release workflow только после отдельного разрешения распространять такие артефакты. [Доступ к артефактам GitHub Actions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts).

## Ручной тег и запуск

1. Владелец сверяет утверждённый полный SHA с `origin/main` и версию в `package.json`, `src-tauri/Cargo.toml` и `src-tauri/tauri.conf.json`. Workflow берёт SHA ветки `main` в момент ручного запуска. Если `main` продвинулся после создания тега, запуск остановится. Сохраните утверждённый тег и отдельно согласуйте дальнейший выпуск.
2. Если тег этой версии отсутствует и создание разрешено, владелец создаёт аннотированный тег и отправляет только его. В примере замените `APPROVED_SHA` на утверждённый полный SHA.

   ```bash
   git fetch origin main
   git rev-parse origin/main
   git ls-remote --tags origin refs/tags/v0.1.3
   git tag -a v0.1.3 APPROVED_SHA -m "CineTogether 0.1.3"
   git push origin refs/tags/v0.1.3:refs/tags/v0.1.3
   ```

3. В Actions выберите **CineTogether Release Draft → Run workflow**, ветку `main` и версию `0.1.3`. Отметьте `allow_public_artifacts` только после разрешения из первого абзаца.
4. Workflow проверит тег и версии, соберёт NSIS, MSI, DMG и ZIP через desktop workflow. На macOS он проверит распакованный `.app`, а на Windows — все четыре архива. После сверки `SHA256SUMS.txt` он создаст черновик для существующего тега.

## Проверка и публикация

В Releases откройте черновик и сверьте тег, SHA и пять вложений с установщиками и контрольными суммами: NSIS, MSI, DMG, ZIP с `.app` и `SHA256SUMS.txt`. Скачайте их в одну папку и выполните `sha256sum --strict -c SHA256SUMS.txt` в Bash с GNU coreutils. Владелец вручную прикладывает шестой файл `WiX-3.14.1-source.zip`, указывает в описании, что это соответствующие исходники для MSI, и отдельно сверяет SHA-256 архива по [уведомлениям для Windows](../LICENSES/windows/INSTALLER-NOTICES.md#msi).

Контрольные артефакты можно хранить в закрытом ручном черновике для проверки. Release workflow при запуске выполняет новую сборку. Для публикации замените контрольные Windows-пакеты на итоговые, [проверьте экран принятия Evergreen и комплект из 22 лицензионных ресурсов](desktop-license-verification.md), затем пересчитайте `SHA256SUMS.txt` для публикуемых установщиков. После финального GO владелец публикует черновик вручную через GitHub Releases. Если черновик уже существует или загрузка прервалась, проверьте его вручную перед новым запуском. [GitHub CLI и проверка существующего тега](https://cli.github.com/manual/gh_release_create).

В отчёте контрольной сборки зафиксируйте фактические версии образов GitHub-hosted runners и Rust toolchain. Desktop workflow использует обновляемые образы и канал Rust stable. При изменении версии Rust сверьте комплект уведомлений стандартной библиотеки.

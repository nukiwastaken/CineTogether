# Проверка лицензий в контрольной сборке

Из корня репозитория запустите `node scripts/verify-license-bundles.mjs --config-only`. Команда сверяет карты ресурсов Tauri с файлами в текущем checkout.

После контрольной сборки на Windows передайте скрипту пути ко всем артефактам. Для просмотра архивов скрипт использует тот же 7-Zip, что и существующая проверка Windows. Для нестандартной установки укажите путь к `7z.exe` в переменной `SEVEN_ZIP`.

```powershell
$bundle = 'src-tauri/target/release/bundle'
$artifacts = @(
  "$bundle/nsis/CineTogether_0.1.3_x64-setup.exe"
  "$bundle/msi/CineTogether_0.1.3_x64_ru-RU.msi"
  "$bundle/dmg/CineTogether_0.1.3_aarch64.dmg"
  "$bundle/CineTogether.app.zip"
)
node scripts/verify-license-bundles.mjs @artifacts
```

Для проверки распакованного `CineTogether.app` передайте путь к каталогу `.app`. Этот режим работает на macOS со штатным Node.js и обращается напрямую к `Contents/Resources/LICENSES`.

Скрипт сверяет имена и содержимое документов NSIS, DMG, ZIP и `.app`. Для MSI он сверяет содержимое файлов в `app.cab`, где имена являются идентификаторами WiX. На контрольной установке обоими Windows установщиками проверьте, что `LICENSES` находится рядом с `cinetogether.exe`, а `README.md`, `LICENSE` и `THIRD_PARTY_NOTICES.md` открываются. На macOS откройте «Показать содержимое пакета» и проверьте доступность этих документов в `Contents/Resources/LICENSES` после копирования приложения из DMG и распаковки ZIP.

Перед публичной поставкой сверьте версию Rust, состав нативной линковки, сгенерированный код и JS-ресурсы с аудитом. Проверьте происхождение установочных компонентов и приложите соответствующий архив исходников WiX к MSI.

Если для публичной поставки Evergreen требуется отдельное принятие условий пользователем, минимальное изменение состоит в настройке штатного `bundle.licenseFile` в профиле Windows и проверке экрана принятия в обоих установщиках. В текущем комплекте условия доступны как ресурс. Приём условий этим ресурсом не фиксируется. [Конфигурация Tauri](https://tauri.app/reference/config/#licensefile).

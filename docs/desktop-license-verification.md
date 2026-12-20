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

На итоговых NSIS и MSI откройте штатный экран из `bundle.licenseFile`. Сверьте текст Evergreen и уведомления §9. Проверьте, что при отмене или без отметки согласия CineTogether и WebView2 не устанавливаются. Затем проверьте успешную установку после согласия, в том числе на Windows без Evergreen Runtime, и удаление CineTogether.

Отдельно проверьте, что NSIS отказывает при `/S`, `/P` и `/UPDATE`, а MSI — при `/qn`, `/passive` и административной распаковке `/a`. В MSI ремонт через стандартное меню обслуживания не показывает лицензию, поэтому для повторной установки с новым согласием используйте удаление и интерактивную установку. Удаление доступно отдельно. [Конфигурация Tauri](https://tauri.app/reference/config/#licensefile) · [Уровни интерфейса Windows Installer](https://learn.microsoft.com/en-us/windows/win32/msi/uilevel).

В итоговых Windows-пакетах проверка ресурсов должна подтвердить 22 файла, включая `LICENSES/windows/nsis-plugin-0.1.2-LICENSE-MIT.txt`. Сборка Desktop #6 предшествовала этим изменениям.

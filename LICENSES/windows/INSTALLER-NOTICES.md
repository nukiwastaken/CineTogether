# Уведомления для установщиков Windows

## NSIS

Проверенный установщик использует NSIS 3.13 со сжатием LZMA. `NSIS-3.13-COPYING.txt` воспроизводит оригинальный `COPYING` с zlib/libpng, CPL 1.0 и специальным исключением для LZMA. Код NSIS и модуля LZMA доступен в [исходном архиве NSIS 3.13](https://sourceforge.net/projects/nsis/files/NSIS%203/3.13/nsis-3.13-src.tar.bz2/download). Версия и механизм получения бинарников зафиксированы в [Tauri bundler 2.11.1](https://static.crates.io/crates/tauri-bundler/tauri-bundler-2.11.1.crate).

Для `nsis_tauri_utils.dll` включены оригинальные MIT и Apache-2.0 из [релиза 0.6.1](https://github.com/tauri-apps/nsis-tauri-utils/releases/tag/nsis_tauri_utils-v0.6.1). SHA-256 DLL из установщика совпадает с опубликованным SHA-256 варианта x86 Unicode. Лог публикации подтверждает четыре зависимости для этой DLL. Для них применён вариант MIT. [Сборка и публикация upstream](https://github.com/tauri-apps/nsis-tauri-utils/actions/runs/44782491012/job/136448554597).

| Зависимость | Оригинальный текст MIT |
| --- | --- |
| `nsis-plugin 0.1.2` | [nsis-plugin-0.1.2-LICENSE-MIT.txt](nsis-plugin-0.1.2-LICENSE-MIT.txt) |
| `semver 1.0.28` | [Общие уведомления Rust](../common/rust-dependencies.txt) |
| `windows-sys 0.61.2` и `windows-link 0.2.1` | [Уведомления Rust для Windows](rust-dependencies.txt) |

Плагин собран для Windows с `no_std` на Rust 1.100.0. Оригинальные тексты [MIT](../common/rust-std/LICENSE-MIT.txt), [Apache-2.0](../common/rust-std/LICENSE-APACHE.txt) и [COPYRIGHT-library](../common/rust-std/COPYRIGHT-library.html) для Rust 1.100.0 побайтово совпадают с приложенными файлами Rust 1.100.1. [Манифест дистрибутива Rust 1.100.0](https://static.rust-lang.org/dist/channel-rust-1.100.0.toml).

## MSI

`WiX-3.14.1-LICENSE.txt` воспроизводит MS-RL из исходников WiX 3.14.1. По §3(A) получателю нужно предоставить исходники включённых файлов WiX, в том числе `WixUIWixca`, вместе с лицензией. Приложите исходный архив тега `wix3141rtm` отдельным вложением `WiX-3.14.1-source.zip` в тот же Release, где размещён MSI, и укажите связь между файлами в описании. Архив содержит исходники и оригинальный `LICENSE.TXT`. SHA-256 проверенной копии: `a56184e798885641821666bd389fe6276f99363f65bae8f88630b17de297fe9f`. [MS-RL точной версии](https://github.com/wixtoolset/wix3/blob/wix3141rtm/LICENSE.TXT) · [Архив исходников WiX](https://codeload.github.com/wixtoolset/wix3/zip/refs/tags/wix3141rtm).

## Microsoft WebView2

Для статического загрузчика SDK приложены оригинальные `LICENSE.txt` и `NOTICE.txt` из [Microsoft.Web.WebView2 1.0.3800.47](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3800.47). Версия подтверждена совпадением SHA-256 `WebView2LoaderStatic.lib` x64 с копией в `webview2-com-sys 0.39.1`.

NSIS и MSI содержат Evergreen Bootstrapper 1.3.329.19, скачанный сборщиком напрямую с Microsoft. Microsoft документирует встраивание bootstrapper и вызов `/silent /install`. По §2(b)(ii) условий Evergreen дистрибьютор должен требовать согласия пользователей с условиями, обеспечивающими Microsoft и её коду не меньшую защиту, и предоставлять уведомления по §9. `WebView2-Evergreen-EULA.html` побайтово совпадает с текущим официальным английским текстом для bootstrapper. В контрольных установщиках этот файл доступен как ресурс после установки. Отдельный механизм согласия с условиями Microsoft в них не настроен. [Лог сборки Windows](https://github.com/nukiwastaken/CineTogether/actions/runs/50622254480/job/156202346296) · [Оригинальный текст Microsoft](https://developer.microsoft.com/microsoft-edge/api/eula/webview2?locale=en-us) · [Руководство Microsoft по распространению WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution).

Профиль Windows использует `bundle.licenseFile` для экрана принятия в NSIS и MSI. В RTF перед оригинальным текстом Microsoft отдельно показаны сведения о передаче данных при включённом SmartScreen по §9(a) и об обновлениях на Windows 7 и 8.1 по §9(b). Установка CineTogether требует интерактивного согласия до запуска bootstrapper. После согласия он может работать тихо. Проверьте этот порядок на итоговых Windows-пакетах. [Конфигурация Tauri](https://tauri.app/reference/config/#licensefile) · [Заявление о конфиденциальности Microsoft](https://aka.ms/privacy) · [Microsoft Edge Privacy Whitepaper](https://learn.microsoft.com/en-us/microsoft-edge/privacy-whitepaper#smartscreen).

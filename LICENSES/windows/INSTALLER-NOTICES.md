# Уведомления для установщиков Windows

## NSIS

Проверенный установщик использует NSIS 3.13 со сжатием LZMA. `NSIS-3.13-COPYING.txt` воспроизводит оригинальный `COPYING` с zlib/libpng, CPL 1.0 и специальным исключением для LZMA. Код NSIS и модуля LZMA доступен в [исходном архиве NSIS 3.13](https://sourceforge.net/projects/nsis/files/NSIS%203/3.13/nsis-3.13-src.tar.bz2/download). Версия и механизм получения бинарников зафиксированы в [Tauri bundler 2.11.1](https://static.crates.io/crates/tauri-bundler/tauri-bundler-2.11.1.crate).

Для `nsis_tauri_utils.dll` включены оригинальные MIT и Apache-2.0 из [релиза 0.6.1](https://github.com/tauri-apps/nsis-tauri-utils/releases/tag/nsis_tauri_utils-v0.6.1). Лицензии зависимостей этой DLL следует сверить по её собственной сборке. Cargo.lock CineTogether описывает только приложение.

## MSI

`WiX-3.14.1-LICENSE.txt` воспроизводит MS-RL из исходников WiX 3.14.1. Лицензия применяется к включённым файлам WiX, в том числе к `WixUIWixca`. Соответствующие исходники доступны в [WiX 3.14.1](https://github.com/wixtoolset/wix3/releases/tag/wix3141rtm). При публичной поставке MSI предоставьте этот точный исходный архив вместе с установщиком и сохраните применимые уведомления. [Архив исходников WiX 3.14.1](https://codeload.github.com/wixtoolset/wix3/zip/refs/tags/wix3141rtm).

## Microsoft WebView2

Для статического загрузчика SDK приложены оригинальные `LICENSE.txt` и `NOTICE.txt` из [Microsoft.Web.WebView2 1.0.3800.47](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3800.47). Версия подтверждена совпадением SHA-256 `WebView2LoaderStatic.lib` x64 с копией в `webview2-com-sys 0.39.1`.

NSIS и MSI также включают Evergreen Bootstrapper, который загружает Evergreen Runtime с серверов Microsoft. В `WebView2-Evergreen-EULA.html` сохранён неизменённый англоязычный текст условий Evergreen, который официальный сайт Microsoft показывает для bootstrapper. Перед публичной поставкой сверьте применимость §2 и §9 к конкретному бинарнику, порядок принятия условий конечным пользователем и наличие дополнительных уведомлений внутри bootstrapper. [Оригинальный текст Microsoft](https://developer.microsoft.com/microsoft-edge/api/eula/webview2?locale=en-us) · [Руководство Microsoft по распространению WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution).

В Windows WebView2 включает Microsoft Defender SmartScreen по умолчанию. При включённом SmartScreen сведения о пользователе собираются и передаются в Microsoft, как описано в документах Microsoft. [Заявление о конфиденциальности Microsoft](https://aka.ms/privacy) · [Microsoft Edge Privacy Whitepaper](https://learn.microsoft.com/en-us/microsoft-edge/privacy-whitepaper#smartscreen).

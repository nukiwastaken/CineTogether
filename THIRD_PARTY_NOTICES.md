# Сторонние компоненты CineTogether

[MIT проекта](LICENSE) применяется к оригинальному коду CineTogether. Сторонние материалы сохраняют свои лицензии. Ниже зафиксированы результаты аудита настроек и зависимостей 0.1.3 и статической проверки установщиков 0.1.2. Состав и документы устанавливаемого 0.1.3 подлежат проверке по его собственным артефактам.

## Клиентские материалы

| Компонент | Состав и уведомления |
| --- | --- |
| React, React DOM, Scheduler, React Router и PocketBase JS SDK | MIT, тексты из пакетов приведены ниже. |
| lucide-react 1.89.0 | ISC для Lucide и MIT для перечисленных в исходной лицензии иконок на основе Feather. Оба текста приведены ниже. |
| Tauri JS | Входная точка Vite импортирует @tauri-apps/api 2.13.0, @tauri-apps/plugin-opener 2.7.3 и @tauri-apps/plugin-clipboard-manager 2.5.0. Сетевой модуль macOS импортирует @tauri-apps/plugin-http 2.10.0. Для плагинов в npm lock-файле указан выбор MIT OR Apache-2.0. Их опубликованные LICENSE.spdx содержат «2019-2022, The Tauri Programme in the Commons Conservancy». Сохраните эти файлы и текст выбранного варианта. |
| eventsource 4.1.1 и eventsource-parser 3.1.1 | MIT. Сетевой модуль macOS использует eventsource, который зависит от eventsource-parser. Тексты из точных npm-архивов приведены ниже. Для Windows ветка ограничена константой платформы Vite. Её устранение из итогового JS проверяется по артефакту. |
| Tailwind CSS 4.3.5 | В CSS приложения есть импорт Tailwind CSS. MIT для распространяемого CSS, включая Preflight, если он присутствует в итоговом CSS. Исходный текст из npm-архива приведён ниже. |
| Literata, четыре WOFF2 из @fontsource-variable/literata 5.3.1 | Copyright 2017 The Literata Project Authors. [SIL OFL 1.1 и исходное уведомление](public/literata-OFL.txt). |
| Manrope, четыре WOFF2 из @fontsource-variable/manrope 5.3.2 | Copyright 2019 The Manrope Project Authors. [SIL OFL 1.1 и исходное уведомление](public/manrope-OFL.txt). |
| [Знак TMDB](public/tmdb.svg) и данные каталога | В разделе «Справка и атрибуция» есть знак и фраза ниже. Владелец подтвердил официальный источник знака и некоммерческое назначение. При публикации сохраните атрибуцию и убедитесь, что знак отображается с соблюдением требований к пропорциям и заметности. [Правила TMDB](https://developer.themoviedb.org/docs/faq). |

This product uses the TMDB API but is not endorsed or certified by TMDB.

Владелец подтвердил, что иконки приложения сделаны на основе логотипа CineTogether. Право на распространение оригинала логотипа и его производных требует отдельного подтверждения. Происхождение сторонних материалов на [демонстрационных снимках](docs/screenshots) также требует подтверждения при публикации этих снимков.

## Нативный код Rust

В [реестре Rust](docs/desktop-rust-licenses.csv) учтены все 503 записи Cargo.lock. Одна относится к самому CineTogether. Для 304 внешних записей использованы локальные манифесты точных версий. Для остальных 198 проверены манифесты из официальных архивов crates.io с контрольными суммами Cargo.lock. В предыдущем аудите требовалась дополнительная проверка 195 записей. По данным текущего кеша дополнительно понадобились три архива. Столбец declared-license передаёт формулировку манифеста, включая историческую запись с косой чертой. Ссылки на файлы из исходных репозиториев даны там, где их удалось сопоставить с исходным коммитом. [Формат индекса Cargo](https://doc.rust-lang.org/cargo/reference/registry-index.html).

| Цель | Обычные целевые зависимости | Только пути сборки и proc-macro | Дополнительные dev-зависимости |
| --- | ---: | ---: | ---: |
| x86_64-pc-windows-msvc | 194 | 86 | 0 |
| aarch64-apple-darwin | 203 | 94 | 0 |

Числа получены из cargo tree с --locked для каждой цели, с исключением crate приложения. target-normal соответствует normal,no-proc-macro, build-or-proc-macro соответствует остатку графа normal,build, outside-graph означает отсутствие в графе этой цели. В обеих целевых группах суммарно 227 уникальных пар имя–версия. Граф показывает кандидатов для нативной поставки. Для точного списка скомпонованного кода нужны карта линковки, данные о копируемых ресурсах и проверка конечных файлов. При проверке кода, сгенерированного сборочными зависимостями, учитывайте их уведомления и лицензии шаблонов. [Параметры cargo tree](https://doc.rust-lang.org/cargo/commands/cargo-tree.html).

Обе платформы используют Tauri, Wry и плагины opener, clipboard-manager, dialog и window-state, включая транзитивный plugin-fs. На Windows в целевом графе также есть single-instance, windows-sys и webview2-com. На macOS есть tauri-plugin-http 2.10.0 и security-framework 3.7.0 (MIT OR Apache-2.0). У JavaScript и Rust частей HTTP-плагина отдельные исходные пакеты. Для нативной части доступен LICENSE_MIT с уведомлением Tauri Apps Contributors. [Архив tauri-plugin-http 2.10.0](https://static.crates.io/crates/tauri-plugin-http/tauri-plugin-http-2.10.0.crate).

### Обязательства по лицензиям

- **MIT, ISC и BSD.** Приложите исходные уведомления об авторских правах и соответствующие тексты лицензий, сохраняя атрибуции вложенных компонентов. Для Zlib сохраняйте применимые уведомления и обозначайте изменённые исходники при их передаче. BSL-1.0 допускает исключение для поставки исключительно в виде машинного объектного кода. Сохраните доступный текст для Windows-компонентов clipboard-win и error-code. [BSL-1.0](https://spdx.org/licenses/BSL-1.0.html).
- **Apache-2.0.** Включите полный текст лицензии и применимые upstream NOTICE. Сохраняйте применимые уведомления и отмечайте модифицированные файлы при их распространении. При выборе лицензии по OR задокументируйте выбранный вариант. Для AND сохраните условия обеих сторон. В целевом графе обеих платформ подтверждены ring 0.17.14 (Apache-2.0 AND ISC, включая уведомления вложенного кода), dpi 0.1.2 (Apache-2.0 AND MIT) и brotli 9.1.5 (BSD-3-Clause AND MIT). Для brotli-decompressor 6.4.2 архив содержит текст BSD-3-Clause, который следует сохранить. [Apache-2.0, раздел 4](https://www.apache.org/licenses/LICENSE-2.0).
- **MPL-2.0.** option-ext 0.2.0 присутствует в обоих целевых графах через dirs-sys. Приложите его LICENSE.txt и укажите получателям, как получить точные соответствующие исходники под MPL, включая возможные изменения. Для неизменённого crate сохраните доступ к точному архиву ниже. cssparser 0.38.0, cssparser-macros 0.7.1, dtoa-short 0.3.5 и selectors 0.41.0 обнаружены на путях сборки. Обязательства по их исходникам возникают при распространении покрываемого MPL кода. [MPL 2.0, разделы 3.1–3.3](https://www.mozilla.org/en-US/MPL/2.0/) · [Архив option-ext 0.2.0](https://static.crates.io/crates/option-ext/option-ext-0.2.0.crate).
- **Unicode-3.0 и CDLA-Permissive-2.0.** Сохраните уведомления из точных версий ICU и других Unicode-crates. Приложите исходный текст соглашения из webpki-roots 1.0.12 при поставке его данных корневых сертификатов. [Unicode License v3](https://www.unicode.org/license.txt) · [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/).
- **OFL 1.1.** Сопровождайте шрифты их исходными уведомлениями и полными текстами OFL. Сохраняйте условия OFL для самих шрифтов и правила об именах при модификации. [SIL OFL 1.1](https://openfontlicense.org/open-font-license-official-text/).
- **Стандартная библиотека Rust.** Обе сборки 0.1.2 использовали rustc 1.100.1 на 20ddd0171 по логам CI. Cargo.lock стандартную библиотеку не описывает. Для 0.1.3 включите COPYRIGHT, соответствующие LICENSE-MIT и LICENSE-APACHE и применимые уведомления и исключения для фактической версии toolchain. [Rust COPYRIGHT](https://github.com/rust-lang/rust/blob/20ddd01716a87c0fcf06ae4752d85a4abc15bcdf/COPYRIGHT).

## Сборка, разработка и отдельный сервер

Vite, TypeScript, CLI Tauri, tauri-build и инструменты обработки CSS используются для подготовки приложения. Next.js собирается отдельным сценарием. Конфигурация Tauri получает Vite dist и не объявляет sidecar или дополнительные ресурсы. Vite подменяет используемые desktop-входом next/link и next/navigation локальными адаптерами. В дереве Next.js присутствует sharp 0.35.6 (Apache-2.0). У @img/sharp-win32-x64 0.35.6 объявлено Apache-2.0 AND LGPL-3.0-or-later. Для macOS ARM64 эта часть дерева содержит @img/sharp-darwin-arm64 0.35.6 (Apache-2.0) и @img/sharp-libvips-darwin-arm64 1.3.5 (LGPL-3.0-or-later). Lightning CSS 1.33.0 (MPL-2.0) используется для обработки CSS. Данные caniuse-lite 1.0.30001832 (CC BY 4.0) используются Browserslist и Next.js. Если данные попадут в поставку, сохраните применимые сведения об авторстве, лицензию и указание на изменения. r-efi 5.3.0 и 7.2.0 объявляют MIT OR Apache-2.0 OR LGPL-2.1-or-later и находятся вне обоих проверенных графов Cargo. [Настройка Tauri](src-tauri/tauri.conf.json) · [Настройка Vite](vite.config.ts) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Сервер [PocketBase 0.40.6](https://github.com/pocketbase/pocketbase/blob/v0.40.6/LICENSE.md) распространяется по MIT. Copyright (c) 2022 - present, Gani Georgiev. Скрипты развёртывания загружают сервер отдельно. При передаче копии сервера приложите его исходную лицензию и уведомления зависимостей. Клиент использует отдельный пакет pocketbase 0.29.0. [Caddy 2.11.9](https://github.com/caddyserver/caddy/blob/v2.11.9/LICENSE) поставляется по Apache-2.0. При перепоставке проверьте состав модулей и их уведомления.

## Статическая проверка установщиков 0.1.2

Проверены NSIS и MSI для Windows x64, DMG и ZIP с .app для macOS ARM64 из [успешного запуска 50545669759](https://github.com/nukiwastaken/CineTogether/actions/runs/50545669759) на 7ed5934. Конфигурация сборки, манифесты, Vite-вход и источники desktop совпадали с 5100bb7 до изменения версии. Установщики изучены как архивы. Проверены обычные и отложенные PE-импорты и зависимости Mach-O. В бинарниках приложения обнаружены имена обоих файлов OFL и tmdb.svg.

| Артефакт | Подтверждённое содержимое |
| --- | --- |
| NSIS | PE x64 CineTogether, встроенный MicrosoftEdgeWebview2Setup.exe, стандартные плагины NSIS, nsis_tauri_utils.dll и ресурс оформления. 7-Zip определил сжатие LZMA. |
| MSI | PE x64 CineTogether в app.cab, WebView2 Bootstrapper, WiX UI ресурсы и WixUIWixca версии 3.14.1.8722. У bootstrapper совпадает хеш с копией в NSIS. |
| DMG и ZIP | Одинаковый Mach-O ARM64, Info.plist, подпись и иконка приложения. Ссылки на WebKit, Security, системную libiconv.2.dylib и другие библиотеки macOS. Отдельных сторонних dylib или Frameworks в .app нет. |

В этих артефактах Sharp, libvips и другие явно идентифицируемые LGPL-компоненты не обнаружены среди файлов и динамических зависимостей приложения. Поиск явных строковых маркеров Sharp/libvips в PE и Mach-O также совпадений не дал. Эта проверка ограничена архивами, таблицами загрузки и строковыми маркерами. Статически встроенный код и сжатое содержимое ресурсов по ним полностью не атрибутируются. Для 0.1.3 нужна отдельная проверка. Если компонент под LGPL будет обнаружен в поставке, выполните условия применимой версии по текстам, уведомлениям, соответствующим исходникам и, где требуется, возможности использовать модифицированную библиотеку. [LGPL-3.0-or-later](https://spdx.org/licenses/LGPL-3.0-or-later.html).

### Дополнения для Windows

- **WebView2.** Оба установщика содержат Evergreen Bootstrapper 1.3.329.19. Полный Evergreen Runtime скачивается bootstrapper. webview2-com-sys 0.39.1 на MSVC подключает WebView2LoaderStatic.lib. Файл x64 в crate побайтово совпал с библиотекой SDK Microsoft.Web.WebView2 1.0.3800.47. Приложите исходные LICENSE.txt (условия BSD-3-Clause) и применимые уведомления из NOTICE.txt этого SDK. Отдельно сверьте условия и уведомления Evergreen Bootstrapper перед выпуском. [Microsoft о поставке WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution) · [Microsoft о статическом загрузчике](https://learn.microsoft.com/en-us/microsoft-edge/webview2/how-to/static) · [Microsoft.Web.WebView2 1.0.3800.47](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3800.47).
- **NSIS 3.13 и LZMA.** Закреплённый tauri-bundler 2.11.1 использует NSIS 3.13. Включите исходные уведомления движка и плагинов (zlib/libpng), CPL-1.0 с исключением для LZMA и предусмотренный CPL доступ к соответствующим исходникам модуля, включая изменения при их наличии. [Лицензии NSIS](https://nsis.sourceforge.io/License) · [Исходники NSIS 3.13](https://sourceforge.net/projects/nsis/files/NSIS%203/3.13/).
- **nsis_tauri_utils 0.6.1.** SHA-256 извлечённой DLL совпал с закреплённым x86 Unicode плагином Tauri bundler. Приложите выбранную лицензию MIT или Apache-2.0, исходное уведомление и применимые лицензии зависимостей DLL из её собственной сборки. [Релиз nsis_tauri_utils 0.6.1](https://github.com/tauri-apps/nsis-tauri-utils/releases/tag/nsis_tauri_utils-v0.6.1).
- **WiX 3.14.1.** Для вложенного WixUIWixca и применимых ресурсов сохраните исходные уведомления и полный MS-RL. Предоставьте получателям соответствующие исходники покрытых WiX файлов вместе с лицензией согласно §3. [Лицензия WiX v3](https://github.com/wixtoolset/wix3/blob/master/src/chm/documents/main/license.html.md) · [Релиз и исходники WiX 3.14.1](https://github.com/wixtoolset/wix3/releases/tag/wix3141rtm).

## Файлы для установщиков 0.1.3

| Где доступны получателю | Что включить |
| --- | --- |
| Windows NSIS/MSI после установки и macOS .app внутри DMG и ZIP | LICENSE проекта, итоговый THIRD_PARTY_NOTICES.md и полные literata-OFL.txt и manrope-OFL.txt. |
| Обе платформы, вместе с уведомлениями | LICENSES/ с оригинальными текстами и NOTICE для поставляемых JS и Rust компонентов, включая предусмотренные лицензиями уведомления вложенного кода. Включите MIT/ISC/BSD и применимые Zlib/BSL, Apache-2.0 и NOTICE, Unicode-3.0, CDLA-Permissive-2.0, MPL-2.0 для option-ext и материалы по стандартной библиотеке Rust. |
| Обе платформы, в уведомлениях или отдельном SOURCE-NOTICES.md | Понятные указания для получения точных MPL-исходников. При наличии изменений предоставьте соответствующие версии с изменениями. |
| Windows NSIS | Материалы NSIS и плагина Tauri, включая CPL-1.0 с исключением, уведомления и доступ к соответствующим исходникам LZMA. |
| Windows MSI | MS-RL, исходные уведомления и соответствующие исходники распространяемых файлов WiX. |
| Windows NSIS и MSI | LICENSE.txt и применимый NOTICE.txt из SDK Microsoft.Web.WebView2 1.0.3800.47. Отдельные условия и уведомления Microsoft для Evergreen Bootstrapper. |

Финальный комплект уведомлений предстоит собрать по манифесту каждого артефакта 0.1.3. Для зависимостей без текста лицензии в архиве используйте подтверждённый текст точного исходного коммита. Проверьте, что получатель может открыть документы после установки. На macOS проверьте наличие документов в Contents/Resources. Атрибуцию TMDB сохраните в интерфейсе.

## Тексты из проверенных пакетов

Совпадающие тексты сгруппированы. Версии указаны для отслеживания источника уведомлений.

### lucide-react 1.89.0

```text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### react 19.3.1, react-dom 19.3.1, scheduler 0.28.0

```text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### react-router 7.18.7, react-router-dom 7.18.7

```text
MIT License

Copyright (c) React Training LLC 2015-2019
Copyright (c) Remix Software Inc. 2020-2021
Copyright (c) Shopify Inc. 2022-2023

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### pocketbase 0.29.0

```text
The MIT License (MIT)
Copyright (c) 2022 - present, Gani Georgiev

Permission is hereby granted, free of charge, to any person obtaining a copy of this software
and associated documentation files (the "Software"), to deal in the Software without restriction,
including without limitation the rights to use, copy, modify, merge, publish, distribute,
sublicense, and/or sell copies of the Software, and to permit persons to whom the Software
is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or
substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING
BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### @tauri-apps/api 2.13.0, tauri 2.13.1, tauri-plugin-clipboard-manager 2.5.0, tauri-plugin-dialog 2.9.0, tauri-plugin-opener 2.7.3, tauri-plugin-window-state 2.5.1

```text
MIT License

Copyright (c) 2017 - Present Tauri Apps Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### reqwest 0.12.28

```text
Copyright (c) 2016-2025 Sean McArthur

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

### serde 1.0.230, serde_json 1.0.157

```text
Permission is hereby granted, free of charge, to any
person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the
Software without restriction, including without
limitation the rights to use, copy, modify, merge,
publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software
is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice
shall be included in all copies or substantial portions
of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF
ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED
TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT
SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR
IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.
```

### tauri-plugin-single-instance 2.5.5

```text
MIT License

Copyright (c) 2017 - Present The Tauri Programme in the Commons Conservancy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### tempfile 3.27.0

```text
Copyright (c) 2015 Steven Allen

Permission is hereby granted, free of charge, to any
person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the
Software without restriction, including without
limitation the rights to use, copy, modify, merge,
publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software
is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice
shall be included in all copies or substantial portions
of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF
ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED
TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT
SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR
IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.
```

### tokio 1.54.2

```text
MIT License

Copyright (c) Tokio Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### windows-sys 0.61.2

```text
MIT License

    Copyright (c) Microsoft Corporation.

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE
```

### eventsource 4.1.1

```text
The MIT License

Copyright (c) EventSource GitHub organisation

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### eventsource-parser 3.1.1

```text
MIT License

Copyright (c) 2026 Espen Hovlandsdal <espen@hovlandsdal.com>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### tailwindcss 4.3.5

```text
MIT License

Copyright (c) Tailwind Labs, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

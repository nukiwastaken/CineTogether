# CineTogether Family 0.1.1

В закрытом репозитории откройте **Actions → CineTogether Family**. Выберите успешную сборку для вашей системы и скачайте архив из раздела Artifacts. Для Windows x64 запустите установщик EXE, для Mac с Apple Silicon откройте DMG и перетащите приложение в Applications. Сборки семейные, без сертификата дистрибуции.

Укажите имя, никнейм и пароль. Выберите личную библиотеку или примите приглашение в библиотеку для двоих. Сохраните пароль в менеджере паролей. Аккаунты с никнеймами не получают письма для восстановления. Старые пользователи могут войти по исходной почте.

Приложение обращается к Firebase Auth и Firestore напрямую. Supabase хранит аватарки и баннеры в приватном бакете profiles. Функция profile-media проверяет доступ через Firestore. Функция family-build передаёт ключ каталога только доверенной сборке GitHub Actions. Установщик содержит ключ TMDB, поэтому распространяйте его только внутри семьи.

Для локальной семейной сборки задайте CINETOGETHER_FAMILY_KEY_FILE с абсолютным путём к файлу ключа TMDB, выполните npm ci и npm run desktop:build. Ключи администрирования Supabase в клиент не входят.

## Справка по исходному проекту

# CineTogether

Общая кинобиблиотека для двоих: вишлист, просмотренные, оценки и выбор фильма на вечер.

## Windows 10 и 11

[Установка, сборка NSIS и MSI, Firebase, тесты и выпуск](docs/windows.md). Для Windows и macOS используется одно приложение Tauri 2. В [частной семейной сборке](docs/windows.md#частная-сборка-для-семьи) каталог подключён сразу. В обычной настольной версии добавьте свой ключ в **Настройки → API → TMDB**.

## Запуск веб-версии

```bash
npm install
npm run dev
```

Демо-код локального режима без Firebase — `CINE-2048`.

## Каталог веб-версии

Поиск фильмов идёт через [TMDB](https://www.themoviedb.org/settings/api). Создайте бесплатный ключ и положите его в `.env.local`:

```
TMDB_API_KEY=ваш_ключ
```

После этого перезапустите `npm run dev`. Ключ остаётся на сервере и не попадает в браузер.

## macOS

[Инструкции по desktop-версии, установке и переносу данных](docs/DESKTOP.md).

## Синхронизация через Firebase

1. Создайте проект в [Firebase Console](https://console.firebase.google.com/), добавьте веб-приложение, включите способ входа **Email/Password** и создайте базу Cloud Firestore.
2. Заполните в `.env.local` значения `NEXT_PUBLIC_FIREBASE_*` из конфигурации веб-приложения. Укажите один проект во всех веб- и десктопных сборках. Vite и Next.js считывают параметры при сборке.
3. Разверните правила Firestore командой `npx firebase-tools deploy --only firestore:rules --project <PROJECT_ID>`. Для веб-версии добавьте её домен в Firebase Authentication, если он используется в сценарии восстановления доступа.
4. Запустите приложение, создайте библиотеку **Для одного** или **Для двоих**. В парной библиотеке откройте меню профиля и создайте код. Партнёру нужно выбрать **Создать аккаунт → У меня есть приглашение** и зарегистрироваться со своей почтой.

Для аватаров и баннеров можно добавить Cloud Storage. Он требует [тариф Blaze](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024). Если используете его, заполните `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, разверните `storage` из `firebase.json` и настройте [CORS для прямого скачивания изображений](https://firebase.google.com/docs/storage/web/download-files#cors_configuration) на веб-домен приложения и origin десктопных сборок. Подписки библиотеки и профили без загруженных изображений работают с пустым параметром Storage.

**Настройки → Перенос локальной библиотеки** добавляет отсутствующие фильмы и коллекции из локальной базы или JSON-копии. Данные на устройстве сохраняются. Чтобы перенести обе оценки старой парной библиотеки, импортируйте копию из двух облачных аккаунтов. Каждый участник выбирает свой профиль из локальной копии.

### Проверка без облачного проекта

Запустите эмуляторы командой `npx firebase-tools emulators:start --project demo-cinetogether --only auth,firestore,storage`. Для этого режима используйте следующие значения в `.env.local`.

```dotenv
NEXT_PUBLIC_FIREBASE_API_KEY=demo-key
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-cinetogether
NEXT_PUBLIC_FIREBASE_APP_ID=demo-app
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-cinetogether.appspot.com
NEXT_PUBLIC_FIREBASE_USE_EMULATORS=true
```

Команда ниже проверяет синхронизацию, приглашение, независимые оценки и доступ к изображениям.

```sh
npx firebase-tools emulators:exec --project demo-cinetogether --only auth,firestore,storage "node scripts/check-firebase.mjs"
```

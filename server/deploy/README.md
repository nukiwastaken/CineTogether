# Самостоятельное развёртывание · Ubuntu 24.04 amd64

Инструкция для чистой системы. Команды выполняются из каталога `server`. На действующем сервере не повторяйте установку и не перезаписывайте файлы окружения. Для этого примера нужен собственный публичный IPv4 и доступ к TCP 80/443. PocketBase принимает соединения только через loopback.

1. Проверьте занятые порты, свободную память и место на диске. При конфликте с другими службами остановите установку.
2. Использовать отдельную службу cine-caddy. Не заменять чужие конфигурации. Не включать журналы запросов с параметрами URL.
3. Установите PocketBase 0.40.6 с hooks и миграциями. При вызове `sudoedit` ниже задайте в `server.env` только переменную `TMDB_READ_TOKEN` со своим токеном TMDB. Не задавайте `CINE_TEST`. Храните секрет вне Git и клиентских файлов.

```sh
set -eu
curl -fL https://github.com/pocketbase/pocketbase/releases/download/v0.40.6/pocketbase_0.40.6_linux_amd64.zip -o pocketbase.zip
echo '0e1f609158ed945f809f8a02ae012aa0427129c66ebb63c1aee76f2c0309373f  pocketbase.zip' | sha256sum -c -
sudo useradd --system --home-dir /var/lib/cinetogether --shell /usr/sbin/nologin cinetogether
sudo install -d /opt/cinetogether
sudo unzip pocketbase.zip pocketbase -d /opt/cinetogether
sudo cp -R pb_hooks pb_migrations /opt/cinetogether/
sudo install -d -m 700 /etc/cinetogether
sudo install -m 600 /dev/null /etc/cinetogether/server.env
sudoedit /etc/cinetogether/server.env
sudo install -m 644 deploy/cinetogether.service /etc/systemd/system/
sudo systemd-analyze verify /etc/systemd/system/cinetogether.service
sudo systemctl daemon-reload
sudo systemctl enable --now cinetogether
```

4. Проверьте запуск PocketBase и применение миграций. Первичного администратора настройте через защищённый доступ к локальному процессу. Не публикуйте панель управления и одноразовую ссылку настройки. Не сохраняйте её в логах.
5. Установите Caddy. Введите собственный IPv4 без схемы и порта. Caddy использует профиль shortlived и HTTP-01, поэтому TCP 80 должен оставаться доступным для продления сертификата.

```sh
set -eu
curl -fL https://github.com/caddyserver/caddy/releases/download/v2.11.9/caddy_2.11.9_linux_amd64.tar.gz -o caddy-linux.tar.gz
echo '5b8cb7faf8726a2028ad96a66e54e6e81e8f361bc6175e5d22bbd997cc5177fb  caddy-linux.tar.gz' | sha256sum -c -
tar -xzf caddy-linux.tar.gz caddy
sudo useradd --system --user-group --home-dir /var/lib/cine-caddy --shell /usr/sbin/nologin cine-caddy
sudo install -d /opt/cine-caddy /etc/cine-caddy
sudo install -m 755 caddy /opt/cine-caddy/caddy
sudo install -m 644 deploy/Caddyfile /etc/cine-caddy/Caddyfile
printf "Публичный IPv4 сервера: "
read -r CINE_DOMAIN
: "${CINE_DOMAIN:?Укажите IPv4}"
printf "CINE_DOMAIN=%s\n" "$CINE_DOMAIN" | sudo tee /etc/cine-caddy/site.env
sudo install -m 644 deploy/cine-caddy.service /etc/systemd/system/
sudo env CINE_DOMAIN="$CINE_DOMAIN" /opt/cine-caddy/caddy validate --config /etc/cine-caddy/Caddyfile
sudo systemctl daemon-reload
sudo systemctl enable --now cine-caddy
```

6. Проверьте HTTPS и недоступность административных маршрутов извне. Настройте [адрес сервиса и разрешения клиента](../../docs/DESKTOP.md). Проверьте вход, синхронизацию по SSE, доступ к защищённым файлам и поиск через TMDB. Прокси ограничивает частоту запросов.

## Приглашения для регистрации

После запуска службы администратор выпускает код на своём сервере из защищённого терминала. Используйте те же каталоги, что и у службы:

```sh
sudo -u cinetogether /opt/cinetogether/pocketbase registration-invite \
  --dir=/var/lib/cinetogether \
  --hooksDir=/opt/cinetogether/pb_hooks \
  --migrationsDir=/opt/cinetogether/pb_migrations
```

Передайте только значение поля `Code` получателю по закрытому каналу. Не записывайте вывод в общие журналы. В базе хранится хеш кода. Приглашение действует 24 часа и погашается при успешной регистрации. Для каждого нового аккаунта создавайте отдельный код. Для объединения библиотек зарегистрированные пользователи отправляют приглашение в приложении.

## Эксплуатация

Первая миграция при CINE_PRODUCTION=1 задаёт ежедневный встроенный backup в 03:15 UTC и две локальные копии. Проверить расписание в Dashboard. Вручную скачать первый ZIP по туннелю и регулярно сохранять резервные копии вне VPS в защищённом месте. ZIP содержит файлы и пароли в виде хешей. Отдельно хранить версию кода и секреты. Встроенные request logs PB выключены. Контролировать обновление сертификата через journalctl -u cine-caddy и срок через openssl s_client -connect "$CINE_DOMAIN:443". При сбое HTTPS проверить доступность порта 80 и журнал ACME. Контролировать ротацию системного journald через journalctl --disk-usage, сервисные сообщения через journalctl -u cinetogether. Не менять глобальные настройки ради приложения.

Еженедельно и перед обновлением проверить df -h, du -sh /var/lib/cinetogether, systemctl show cinetogether -p MemoryCurrent -p MemoryPeak -p NRestarts и free -h. Не начинать обновление при запасе меньше 1 ГиБ или меньше трёх размеров данных. Проверить размер архива и свободное место перед первым backup. При нехватке остановить новые загрузки, вынести копии, проверить их целостность.

Восстановление сначала проверить на отдельной чистой локальной БД с тем же бинарником и hooks через Dashboard → Backups → Upload → Restore. Проверить вход, обе оценки, обложки и права. Для отката закрыть публичный доступ, остановить службу, сохранить текущий каталог данных, вернуть прежнюю версию кода и проверенный снимок с правами cinetogether:cinetogether и 0700 на каталоге. Запустить, проверить до открытия доступа. Изменения после снимка могут быть потеряны. При неудаче первого запуска отключить только созданную службу и её сайт Caddy.

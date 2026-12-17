# Ubuntu 24.04, amd64

Рабочая конфигурация защищает IP 138.124.79.87 через Let’s Encrypt. В Caddyfile переменная CINE_DOMAIN содержит IPv4 без схемы. Сборка приложения использует тот же IP с https:// в .env.production и connect-src Tauri. Службы cinetogether и cine-caddy уже включены. Следующие команды установки только для чистой системы. Не перезаписывать рабочий server.env.

1. Проверить доступность TCP 80/443 извне, вывод `sudo ss -lntup` (включая UDP 443 для HTTP/3 и TCP 8090), `free -h`, `df -h /`, `docker ps` и связь VPN до работ. При конфликте остановиться. Сеть, firewall, Docker и VPN не менять.
2. Использовать отдельную службу cine-caddy. Не заменять чужие конфигурации. Не включать журналы запросов с параметрами URL.
3. Подготовить PB командами ниже из каталога server. Каталоги кода принадлежат root. Установить только проверенный архив. Не копировать тестовые базы.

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

4. Записать в server.env только TMDB_READ_TOKEN с новым Read Access Token. Никогда не задавать CINE_TEST. Отозвать прежний встроенный ключ до выпуска. Служба подавляет stdout с установочным URL. При необходимости первоначальной настройки администратора в окно обслуживания остановить службу и запустить PB вручную на loopback от cinetogether с теми же путями данных, hooks и миграций. Открыть одноразовую ссылку из локального терминала через SSH-туннель, заменив порт на 18090. Создать первого администратора, завершить ручной процесс и запустить службу. Не сохранять ссылку в логах. Админку открывать только туннелем `ssh -L 18090:127.0.0.1:8090 user@host` по http://127.0.0.1:18090/_/. Включить MFA при наличии подходящего фактора. Не передавать реквизиты клиенту.
5. После проверки локального health установить Caddy из каталога server на чистом VPS. Штатный Caddyfile использует профиль shortlived и HTTP-01. Оставить открытым входящий TCP 80 для продления. Состояние ACME сохраняется в /var/lib/cine-caddy. Админский API Caddy выключен.

```sh
set -eu
curl -fL https://github.com/caddyserver/caddy/releases/download/v2.11.9/caddy_2.11.9_linux_amd64.tar.gz -o caddy-linux.tar.gz
echo '5b8cb7faf8726a2028ad96a66e54e6e81e8f361bc6175e5d22bbd997cc5177fb  caddy-linux.tar.gz' | sha256sum -c -
tar -xzf caddy-linux.tar.gz caddy
sudo useradd --system --user-group --home-dir /var/lib/cine-caddy --shell /usr/sbin/nologin cine-caddy
sudo install -d /opt/cine-caddy /etc/cine-caddy
sudo install -m 755 caddy /opt/cine-caddy/caddy
sudo install -m 644 deploy/Caddyfile /etc/cine-caddy/Caddyfile
echo CINE_DOMAIN=138.124.79.87 | sudo tee /etc/cine-caddy/site.env
sudo install -m 644 deploy/cine-caddy.service /etc/systemd/system/
sudo env CINE_DOMAIN=138.124.79.87 /opt/cine-caddy/caddy validate --config /etc/cine-caddy/Caddyfile
sudo systemctl daemon-reload
sudo systemctl enable --now cine-caddy
```

6. Проверить HTTPS,  404 для /_/ и /api/collections/_superusers/auth-with-password, SSE, доступ к защищённым файлам, вход и VPN. Закрыть регистрацию после создания семейных аккаунтов через ограничение /api/cine/register в Caddy. Начальный лимит 20 аккаунтов. PB учитывает X-Real-IP, который перезаписывает Caddy. Порт 8090 остаётся локальным.

## Эксплуатация

Первая миграция при CINE_PRODUCTION=1 задаёт ежедневный встроенный backup в 03:15 UTC и две локальные копии. Проверить расписание в Dashboard. Вручную скачать первый ZIP по туннелю и регулярно сохранять резервные копии вне VPS в защищённом месте. ZIP содержит файлы и пароли в виде хешей. Отдельно хранить версию кода и секреты. Встроенные request logs PB выключены. Контролировать обновление сертификата через journalctl -u cine-caddy и срок через openssl s_client -connect 138.124.79.87:443. При сбое HTTPS проверить доступность порта 80 и журнал ACME. Контролировать ротацию системного journald через journalctl --disk-usage, сервисные сообщения через journalctl -u cinetogether. Не менять глобальные настройки ради приложения.

Еженедельно и перед обновлением проверить df -h, du -sh /var/lib/cinetogether, systemctl show cinetogether -p MemoryCurrent -p MemoryPeak -p NRestarts и free -h. Не начинать обновление при запасе меньше 1 ГиБ или меньше трёх размеров данных. Проверить размер архива и свободное место перед первым backup. При нехватке остановить новые загрузки, вынести копии, проверить их целостность.

Восстановление сначала проверить на отдельной чистой локальной БД с тем же бинарником и hooks через Dashboard → Backups → Upload → Restore. Проверить вход, обе оценки, обложки и права. Для отката закрыть публичный доступ, остановить службу, сохранить текущий каталог данных, вернуть прежнюю версию кода и проверенный снимок с правами cinetogether:cinetogether и 0700 на каталоге. Запустить, проверить до открытия доступа. Изменения после снимка могут быть потеряны. При неудаче первого запуска отключить только созданную службу и её сайт Caddy.

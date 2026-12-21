"""Run with python3 server/tests/watch_progress.py /path/to/pocketbase (0.40.6)."""
import json
import secrets
import shutil
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
from contextlib import closing
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, build_opener, ProxyHandler

server = Path(__file__).resolve().parents[1]
binary = Path(sys.argv[1]).resolve()
records = "/api/collections/watch_progress/records"
progress = "/api/cine/watch-progress"
opener = build_opener(ProxyHandler({}))


def request(path, token="", body=None, method=None, status=200):
    req = Request(base + path, json.dumps(body).encode() if body is not None else None,
                  {"Content-Type": "application/json", "Authorization": token}, method=method)
    try:
        response = opener.open(req, timeout=10)
    except HTTPError as exc:
        response = exc
    with response:
        data = response.read()
        assert response.status == status, (path, response.status, data)
        return json.loads(data) if data else None


def movie(i, position=120):
    return dict(titleId=f"m-{i}", season=0, episode=0, position=position)


def save(token, body, status=200):
    return request(progress + "/save", token, body, status=status)


def listing(token):
    return request(records + "?sort=-updated,-id&perPage=50", token)


def remove(token, key):
    request(progress + "/" + key, token, method="DELETE", status=204)


def check():
    def login(name):
        return request("/api/collections/users/auth-with-password",
                       body=dict(identity=name, password=password))["token"]

    a, b, other = login("alice"), login("bob"), login("alice")
    save("", movie(1), 401)
    first = save(a, movie(1))
    key = first["id"]
    request(progress + "/" + key, method="DELETE", status=401)
    for invalid in ("bad-id", "0" * 16, "X" * 15):
        request(progress + "/" + invalid, a, method="DELETE", status=400)
    time.sleep(.02)
    updated = save(other, movie(1, 42))
    assert updated["id"] == key and updated["created"] == first["created"]
    assert updated["updated"] > first["updated"]
    assert listing(a)["items"][0]["position"] == 42
    assert listing(b)["totalItems"] == listing("")["totalItems"] == 0
    request(records + "/" + key, b, status=404)
    request(records, a, movie(2), status=403)
    request(records + "/" + key, a, {"position": 4}, "PATCH", 403)
    request(records + "/" + key, a, method="DELETE", status=403)
    remove(b, key)
    assert listing(a)["totalItems"] == 1
    assert save(b, movie(1))["id"] != key
    print("PASS ownership, direct CRUD restrictions, second login and update")
    for patch in [dict(user=first["user"]), dict(position=-1), dict(position=1.5),
                  dict(position=360000), dict(position="4"), dict(position=True),
                  dict(titleId="m-0"), dict(titleId="x-1"), dict(season=1),
                  dict(titleId="t-1"), dict(episode=1), dict(position=None)]:
        save(a, {**movie(1), **patch}, 400)
    save(a, {}, 400)
    for episode in (1, 2):
        save(a, dict(titleId="t-1", season=1, episode=episode, position=359999))
    assert listing(a)["totalItems"] == 3
    remove(a, key)
    remove(a, key)
    assert listing(other)["totalItems"] == 2
    print("PASS validation, episodes and idempotent deletion")
    with ThreadPoolExecutor(6) as pool:
        ids = list(pool.map(lambda i: save(a, movie(3, i))["id"], range(12)))
        assert len(set(ids)) == 1
        list(pool.map(lambda i: save(a, movie(i)), range(4, 51)))
        assert listing(a)["totalItems"] == 50
        time.sleep(.02)
        save(a, dict(titleId="t-1", season=1, episode=1, position=0))
        save(a, movie(51))
        titles = listing(a)["items"]
        assert [x["episode"] for x in titles if x["titleId"] == "t-1"] == [1]
        list(pool.map(lambda i: save(a, movie(i)), range(52, 65)))
    assert listing(a)["totalItems"] == 50 and listing(b)["totalItems"] == 1
    print("PASS concurrent upsert, recent-first eviction and per-user limit")


with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    shutil.copytree(server / "pb_hooks", root / "pb_hooks")
    migration = "1797000002_watch_progress.js"
    shutil.copytree(server / "pb_migrations", root / "pb_migrations",
                    ignore=shutil.ignore_patterns(migration))
    password = secrets.token_hex(16)
    (root / "pb_hooks/test.pb.js").write_text("""
$app.rootCmd.addCommand(new Command({use:"seed-users", run:() => {
  const lib = new Record($app.findCollectionByNameOrId("libraries"))
  lib.set("mode", "duo")
  $app.save(lib)
  for (const name of ["alice","bob"]) {
    const u = new Record($app.findCollectionByNameOrId("users"))
    u.set("library", lib.id)
    u.set("username",name)
    u.setPassword("PASSWORD")
    $app.save(u)
  }
}}))
$app.rootCmd.addCommand(new Command({use:"run-cleanup", run:() => {
  $app.cron().jobs().find(j => j.id() === "cine_watch_progress_cleanup").run()
}}))
""".replace("PASSWORD", password))
    cmd = [str(binary), "--dir=./pb_data", "--hooksDir=./pb_hooks",
           "--migrationsDir=./pb_migrations", "--hooksWatch=false"]

    def run(*args):
        subprocess.run(cmd + list(args), cwd=root, check=True)

    run("migrate", "up")
    run("seed-users")
    shutil.copy(server / "pb_migrations" / migration, root / "pb_migrations")
    run("migrate", "up")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        host = "127.0.0.1:" + str(sock.getsockname()[1])
    base = "http://" + host
    proc = subprocess.Popen(cmd + ["serve", "--http=" + host], cwd=root,
                            stdout=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                request("/api/health")
                break
            except URLError:
                time.sleep(.05)
        check()
    finally:
        proc.terminate()
        proc.wait(timeout=10)
    with closing(sqlite3.connect(root / "pb_data/data.db")) as db:
        try:
            db.execute("""INSERT INTO watch_progress (id,user,titleId,season,episode,position)
                          SELECT 'testduplicate01',user,titleId,season,episode,position
                          FROM watch_progress LIMIT 1""")
        except sqlite3.IntegrityError as exc:
            assert "UNIQUE constraint failed: watch_progress.user" in str(exc)
            db.rollback()
        else:
            raise AssertionError("Composite index allowed a duplicate")
        print("PASS database unique constraint")
        keys = db.execute("SELECT id FROM watch_progress ORDER BY updated LIMIT 2").fetchall()
        for (key,), days in zip(keys, (91, 89)):
            db.execute("UPDATE watch_progress SET updated=strftime('%Y-%m-%d %H:%M:%fZ','now',?) WHERE id=?",
                       (f"-{days} days", key))
        db.commit()
        run("run-cleanup")
        remaining = db.execute("SELECT id FROM watch_progress").fetchall()
        assert len(remaining) == 50 and keys[0] not in remaining and keys[1] in remaining
        print("PASS actual cron job, 91-day deletion and 89-day retention")

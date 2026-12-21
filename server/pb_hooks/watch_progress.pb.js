/// <reference path="../pb_data/types.d.ts" />
routerAdd("POST", "/api/cine/watch-progress/save", e => {
  const body = e.requestInfo().body
  const {titleId, season, episode, position} = body
  const inRange = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
  if (Object.keys(body).length !== 4 ||
      typeof titleId !== "string" || !/^[mt]-[1-9][0-9]{0,11}$/.test(titleId) ||
      !inRange(position, 0, 359999) ||
      (titleId.startsWith("m-")
        ? season !== 0 || episode !== 0
        : !inRange(season, 1, 9999) || !inRange(episode, 1, 9999))) {
    throw new BadRequestError("Invalid watch progress")
  }

  const user = e.auth.id
  let record
  $app.runInTransaction(tx => {
    const [existing] = tx.findRecordsByFilter("watch_progress",
      "user={:user} && titleId={:titleId} && season={:season} && episode={:episode}",
      "", 1, 0, {user, titleId, season, episode})
    record = existing || new Record(tx.findCollectionByNameOrId("watch_progress"))
    if (!existing) {
      record.set("user", user)
      record.set("titleId", titleId)
      record.set("season", season)
      record.set("episode", episode)
    }
    record.set("position", position)
    tx.save(record)

    // Keep the new record even if several writes share a millisecond.
    if (!existing) {
      const overflow = tx.findRecordsByFilter("watch_progress",
        "user={:user} && id!={:id}", "-updated,-id", 0, 49, {user, id:record.id})
      for (const old of overflow) tx.delete(old)
    }
  })
  return e.json(200, record)
}, $apis.requireAuth("users"), $apis.bodyLimit(4096))

// Both finishing a title and dismissing its card remove only this bookmark.
routerAdd("DELETE", "/api/cine/watch-progress/{id}", e => {
  const id = e.request.pathValue("id")
  if (!/^[a-z0-9]{15}$/.test(id)) throw new BadRequestError("Invalid bookmark ID")
  $app.runInTransaction(tx => {
    const [record] = tx.findRecordsByFilter("watch_progress",
      "user={:user} && id={:id}", "", 1, 0, {user:e.auth.id, id})
    if (record) tx.delete(record)
  })
  return e.noContent(204)
}, $apis.requireAuth("users"))

cronAdd("cine_watch_progress_cleanup", "20 4 * * *", () => {
  const cutoff = new Date(Date.now() - 90 * 86400000).toISOString().replace("T", " ")
  $app.runInTransaction(tx => {
    const expired = tx.findRecordsByFilter("watch_progress", "updated < {:cutoff}", "", 0, 0, {cutoff})
    for (const record of expired) tx.delete(record)
  })
})

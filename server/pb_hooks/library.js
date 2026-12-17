module.exports = (tx,user,action,b,event) => {
  function check(ok) { if (!ok) throw new BadRequestError("Invalid operation") }
  function allow(ok) { if (!ok) throw new ForbiddenError("Access denied") }
  function find(table,filter,params) {
    return tx.findRecordsByFilter(table,filter,"",1,0,params)[0]
  }
  function make(table) { return new Record(tx.findCollectionByNameOrId(table)) }
  function save(record,fields) {
    for (const key of Object.keys(fields)) record.set(key,fields[key])
    tx.save(record)
    return record
  }
  const uid = user.id
  let id = user.getString("library")
  if (action === "join") {
    let current, source
    if (id) {
      check(b.accept === true && b.library === id && b.code)
      current = find("profiles","library={:id} && user={:uid}",{id,uid})
      allow(current && current.getString("slot")==="owner")
      allow(!find("profiles","library={:id} && slot='partner'",{id}))
      source = tx.findRecordById("libraries",id)
      if (source.getInt("revision") !== b.revision) throw new ApiError(409,"Library changed")
      if (b.transfer !== true && (source.getString("tonightId") || find("entries","library={:id}",{id}) ||
          find("movie_collections","library={:id}",{id}))) {
        throw new ApiError(409,"Library is not empty")
      }
    } else {
      check(!b.accept && typeof b.name === "string" && b.name.trim() && ["solo","duo"].includes(b.mode))
    }
    let library
    if (b.code) {
      check(typeof b.code === "string" && /^[a-f0-9]{32}$/.test(b.code))
      const invite = find("invites","codeHash={:h}",{h:$security.sha256(b.code)})
      allow(invite && !invite.getString("acceptedBy") && invite.getFloat("expiresAt") > Date.now())
      library = tx.findRecordById("libraries",invite.getString("library"))
      allow(library.id!==id && library.getString("mode")==="duo")
      allow(find("profiles","library={:id} && slot='owner'",{id:library.id}))
      allow(!find("profiles","library={:id} && slot='partner'",{id:library.id}))
      if (source && b.transfer === true) {
        const target = library.id
        const rows = table => tx.findRecordsByFilter(table,"library={:id}","",0,0,{id})
        for (const entry of rows("entries")) {
          const existing = find("entries","library={:target} && titleId={:title}",
            {target,title:entry.getString("titleId")})
          if (!existing) {
            save(entry,{library:target})
            continue
          }
          // Keep the host's shared fields and attach the incoming user's own score.
          const score = find("ratings","entry={:entry} && user={:uid}",{entry:entry.id,uid})
          if (score) save(score,{entry:existing.id})
        }
        for (const collection of rows("movie_collections")) {
          const clientId = collection.getString("clientId")
          const duplicate = find("movie_collections","library={:target} && clientId={:clientId}",{target,clientId})
          save(collection,{library:target,clientId:duplicate ? "col-"+$security.randomString(32) : clientId})
        }
        if (!library.getString("tonightId")) library.set("tonightId",source.getString("tonightId"))
      }
      save(invite,{acceptedBy:uid})
      save(library,{revision:library.getInt("revision")+1})
    } else library = save(make("libraries"),{mode:b.mode,revision:1})
    save(user,{library:library.id})
    if (current) {
      save(current,{library:library.id,slot:"partner"})
      const outgoing = find("invites","library={:id}",{id})
      if (outgoing) save(outgoing,{expiresAt:1})
    } else {
      save(make("profiles"),{library:library.id,user:uid,slot:b.code?"partner":"owner",
        name:b.name.trim(),username:user.getString("username"),favoriteIds:[]})
    }
    return {id:library.id}
  }
  allow(id && id===b.library)
  const library = tx.findRecordById("libraries",id)
  const profile = find("profiles","library={:id} && user={:uid}",{id,uid})
  allow(profile)
  function change() {
    if (action==="invite") {
      allow(profile.getString("slot")==="owner" && !find("profiles","library={:id} && slot='partner'",{id}))
      const code = $security.randomStringWithAlphabet(32,"0123456789abcdef")
      save(find("invites","library={:id}",{id}) || make("invites"),
        {library:id,codeHash:$security.sha256(code),expiresAt:Date.now()+86400000})
      library.set("mode","duo")
      return {code}
    }
    return require(__hooks+"/changes.js")({tx,uid,id,profile,library,action,b,event,find,make,save,allow,check})
  }
  const result = change()
  save(library,{revision:library.getInt("revision")+1})
  return result
}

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
    check(!id && typeof b.name === "string" && b.name.trim() && ["solo","duo"].includes(b.mode))
    let library
    if (b.code) {
      check(typeof b.code === "string" && /^[a-f0-9]{32}$/.test(b.code))
      const invite = find("invites","codeHash={:h}",{h:$security.sha256(b.code)})
      allow(invite && !invite.getString("acceptedBy") && invite.getFloat("expiresAt") > Date.now())
      library = tx.findRecordById("libraries",invite.getString("library"))
      allow(library.getString("mode")==="duo" && !find("profiles","library={:id} && slot='partner'",{id:library.id}))
      save(invite,{acceptedBy:uid})
      save(library,{revision:library.getInt("revision")+1})
    } else library = save(make("libraries"),{mode:b.mode,revision:1})
    save(user,{library:library.id})
    save(make("profiles"),{library:library.id,user:uid,slot:b.code?"partner":"owner",
      name:b.name.trim(),username:user.getString("username"),favoriteIds:[]})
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

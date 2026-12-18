// Local administrator command only. Only the digest is stored.
$app.rootCmd.addCommand(new Command({
  use: "registration-invite",
  run: cmd => {
    const code = $security.randomStringWithAlphabet(48,"0123456789abcdef")
    const invite = new Record($app.findCollectionByNameOrId("registration_invites"))
    invite.set("codeHash",$security.sha256(code))
    invite.set("expiresAt",new Date(Date.now()+86400000).toISOString())
    $app.save(invite)
    cmd.println("Invite ID: "+invite.id+" Code: "+code)
  }
}))

routerAdd("POST","/api/cine/register",e => {
  const b = e.requestInfo().body
  if (typeof b.username !== "string" || !/^[a-z0-9_]{3,20}$/.test(b.username) ||
      typeof b.password !== "string" || b.password.length < 8 || b.password.length > 72)
    throw new BadRequestError("Invalid credentials")
  if (typeof b.registrationCode !== "string" || !/^[a-f0-9]{48}$/.test(b.registrationCode))
    throw new ForbiddenError("Registration unavailable")
  $app.runInTransaction(tx => {
    const [invite] = tx.findRecordsByFilter("registration_invites","codeHash={:hash}","",1,0,
      {hash:$security.sha256(b.registrationCode)})
    if (!invite || invite.getBool("revoked") || invite.getString("usedAt") ||
        !(invite.getDateTime("expiresAt").unix() > Math.floor(Date.now()/1000)))
      throw new ForbiddenError("Registration unavailable")
    if (tx.countRecords("users") >= 20) throw new ForbiddenError("Registration closed")
    invite.set("usedAt",new Date().toISOString())
    tx.save(invite)
    const user = new Record(tx.findCollectionByNameOrId("users"))
    user.set("username",b.username)
    user.setPassword(b.password)
    tx.save(user)
  })
  return e.json(200,{ok:true})
},$apis.bodyLimit(4096))

routerAdd("POST","/api/cine/{action}",e => {
  const action = e.request.pathValue("action")
  const data = e.requestInfo().body
  let result
  $app.runInTransaction(tx => {
    const user = tx.findRecordById("users",e.auth.id)
    result = require(__hooks+"/library.js")(tx,user,action,data,e)
  })
  return e.json(200,result || {ok:true})
},$apis.requireAuth("users"),$apis.bodyLimit(1200000))

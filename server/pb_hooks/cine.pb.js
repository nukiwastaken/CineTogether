routerAdd("POST","/api/cine/register",e => {
  const b = e.requestInfo().body
  if (typeof b.username !== "string" || !/^[a-z0-9_]{3,20}$/.test(b.username) ||
      typeof b.password !== "string" || b.password.length < 8 || b.password.length > 72)
    throw new BadRequestError("Invalid credentials")
  $app.runInTransaction(tx => {
    if (tx.countRecords("users") >= 20) throw new ForbiddenError("Registration closed")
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

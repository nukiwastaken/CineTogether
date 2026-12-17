/// <reference path="../pb_data/types.d.ts" />
migrate(app => {
  const users = app.findCollectionByNameOrId("users")
  const text = (name, max, required = false) => ({name, type:"text", required, max})
  const relation = (name, target, required = true) => ({
    name, type:"relation", collectionId:target.id, maxSelect:1, required, cascadeDelete:required
  })
  const number = name => ({name, type:"number", onlyInt:true, min:0})
  const list = (name, maxSize) => ({name, type:"json", maxSize})
  const unique = (table, fields) => "CREATE UNIQUE INDEX idx_"+table+"_"+fields.join("_")+" ON "+table+" ("+fields.join(",")+")"
  const member = "@request.auth.id != '' && @request.auth.library != '' && "
  function create(name, fields, keys, scope = "library") {
    const rule = scope ? member+scope+" = @request.auth.library" : null
    const collection = new Collection({type:"base", name, fields, listRule:rule, viewRule:rule,
      indexes:keys.map(key => unique(name,key))})
    app.save(collection)
    return collection
  }
  const libraries = create("libraries", [
    {name:"mode",type:"select",values:["solo","duo"],required:true,maxSelect:1},
    text("tonightId",24), number("revision")
  ], [], "id")
  const lib = relation("library",libraries)
  const user = relation("user",users)
  users.fields.removeByName("avatar")
  users.fields.removeByName("name")
  users.fields.add(new TextField({name:"username",pattern:"^[a-z0-9_]{3,20}$",required:true,max:20}))
  users.fields.add(new RelationField(relation("library",libraries,false)))
  users.indexes = [...users.indexes, unique("users",["username"])]
  users.fields.getByName("email").required = false
  users.passwordAuth.identityFields = ["username"]
  users.listRule = users.viewRule = "id = @request.auth.id"
  users.createRule = users.updateRule = users.deleteRule = null
  app.save(users)
  const image = (name, size) => ({name,type:"file",maxSelect:1,maxSize:size*1024,protected:true,mimeTypes:["image/webp"]})
  create("profiles",[lib,user,{name:"slot",type:"select",values:["owner","partner"],maxSelect:1,required:true},
    text("username",20,true),text("name",80,true),text("status",160),list("favoriteIds",4096),
    image("avatar",256),image("banner",640)], [["user"],["library","slot"]])
  create("invites",[lib,text("codeHash",64,true),number("expiresAt"),relation("acceptedBy",users,false)],
    [["library"],["codeHash"]],null)
  const entries = create("entries",[lib,text("titleId",24,true),text("status",8),text("previousWatchStatus",8),
    {name:"favorite",type:"bool"},number("addedAt"),number("watchedAt"),text("comment",10000),relation("addedBy",users)],
    [["library","titleId"]])
  create("ratings",[relation("entry",entries),user,{...number("score"),min:1,max:10,required:true}],
    [["entry","user"]],"entry.library")
  create("movie_collections",[lib,text("clientId",80,true),text("title",500,true),text("description",10000),
    list("movieIds",131072),number("createdAt")],[["library","clientId"]])
  const settings = app.settings()
  settings.rateLimits.enabled = true
  settings.rateLimits.rules = [
    {label:"/api/cine/register",duration:600,maxRequests:10},
    {label:"/api/cine/join",duration:60,maxRequests:10},
    {label:"/api/cine/tmdb",duration:60,maxRequests:240},
    {label:"*:authWithPassword",duration:60,maxRequests:15},
    {label:"/api/",duration:60,maxRequests:600}
  ]
  if ($os.getenv("CINE_PRODUCTION")==="1") {
    settings.trustedProxy.headers = ["X-Real-IP"]
    settings.backups.cron = "15 3 * * *"
    settings.backups.cronMaxKeep = 2
  }
  settings.logs.maxDays = 0
  app.save(settings)
})

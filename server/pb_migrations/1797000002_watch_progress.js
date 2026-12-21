/// <reference path="../pb_data/types.d.ts" />
migrate(app => {
  const users = app.findCollectionByNameOrId("users")
  const own = "@request.auth.id != '' && @request.auth.collectionName = 'users' && user = @request.auth.id"
  const integer = (name, max) => ({name, type:"number", onlyInt:true, min:0, max})
  app.save(new Collection({
    name:"watch_progress", type:"base",
    listRule:own, viewRule:own,
    createRule:null, updateRule:null, deleteRule:null,
    fields:[
      {name:"user", type:"relation", collectionId:users.id, maxSelect:1, required:true, cascadeDelete:true},
      {name:"titleId", type:"text", required:true, max:14, pattern:"^[mt]-[1-9][0-9]{0,11}$"},
      integer("season", 9999), integer("episode", 9999), integer("position", 359999),
      {name:"created", type:"autodate", onCreate:true, onUpdate:false},
      {name:"updated", type:"autodate", onCreate:true, onUpdate:true}
    ],
    indexes:[
      "CREATE UNIQUE INDEX idx_progress_title ON watch_progress (user,titleId,season,episode)",
      "CREATE INDEX idx_progress_recent ON watch_progress (user,updated,id)"
    ]
  }))
}, app => {
  app.delete(app.findCollectionByNameOrId("watch_progress"))
})

migrate(app => {
  const users = app.findCollectionByNameOrId("users")
  users.createRule = null
  app.save(users)
  app.save(new Collection({
    name: "registration_invites", type: "base",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      {name:"codeHash",type:"text",required:true,pattern:"^[a-f0-9]{64}$"},
      {name:"expiresAt",type:"date",required:true},
      {name:"revoked",type:"bool"},
      {name:"usedAt",type:"date"}
    ],
    indexes:["CREATE UNIQUE INDEX idx_registration_hash ON registration_invites (codeHash)"]
  }))
})

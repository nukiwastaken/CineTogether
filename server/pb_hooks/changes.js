module.exports = ({tx,uid,id,profile,library,action,b,event,find,make,save,allow,check}) => {
  function title(value) {
    check(typeof value==="string" && /^[mt]-[1-9][0-9]{0,11}$/.test(value))
    return value
  }
  function titles(items,max) {
    check(Array.isArray(items) && items.length<=max)
    return Array.from(new Set(items.map(title)))
  }
  function before(expected,current) {
    if (expected !== current) throw new ApiError(409,"Library changed")
  }
  function collection(c,importing) {
    check(typeof c.id==="string" && /^[a-zA-Z0-9_-]{1,80}$/.test(c.id))
    const row = find("movie_collections","library={:id} && clientId={:key}",{id,key:c.id})
    if (importing || action==="create") {
      if (!row) {
        check(typeof c.title==="string" && c.title.trim() && typeof c.description==="string")
        save(make("movie_collections"),{library:id,clientId:c.id,title:c.title,description:c.description,
          createdAt:importing?c.createdAt:Date.now(),movieIds:titles(c.movieIds,5000)})
      }
      return
    }
    check(row)
    if (action==="delete") {tx.delete(row);return}
    const movie = title(c.movieId)
    const ids = row.getStringSlice("movieIds").filter(item => item!==movie)
    check(typeof c.add==="boolean")
    if (c.add) ids.push(movie)
    save(row,{movieIds:titles(ids,5000)})
  }
  function entry(data,importing) {
    const key = title(data.movieId)
    let row = find("entries","library={:id} && titleId={:key}",{id,key})
    if (action==="remove") {
      if (row) tx.delete(row)
      if (library.getString("tonightId")===key) library.set("tonightId","")
      if (data.full) {
        for (const c of tx.findRecordsByFilter("movie_collections","library={:id}","",0,0,{id})) {
          const ids = c.getStringSlice("movieIds")
          if (ids.includes(key)) save(c,{movieIds:ids.filter(item=>item!==key)})
        }
      }
      return
    }
    const patch = data.patch || {}
    check(importing || data.score !== undefined || Object.keys(patch).length>0)
    const fields = {}
    if (!row || !importing) {
      for (const key of Object.keys(patch)) {
        const value = patch[key]
        switch (key) {
          case "status": check([null,"watched","want","later"].includes(value));break
          case "previousWatchStatus": check([null,"want","later"].includes(value));break
          case "favorite": check(typeof value==="boolean");break
          case "comment": check(typeof value==="string");break
          case "watchedAt": check(value===null || Number.isSafeInteger(value) && value>=0);break
          default: check(false)
        }
        if (!importing) {
          const current = key==="favorite" ? !!row && row.getBool(key) :
            key==="watchedAt" ? (row && row.getFloat(key)) || null : (row && row.getString(key)) || null
          before(data.expected[key],current)
        }
        fields[key] = value
      }
      if (!row) Object.assign(fields,{library:id,titleId:key,addedBy:uid,
        addedAt:importing && Number.isSafeInteger(data.addedAt)?data.addedAt:Date.now()})
      row = save(row || make("entries"),fields)
    }
    if (data.score!==undefined) {
      const rating = find("ratings","entry={:entry} && user={:uid}",{entry:row.id,uid})
      if (importing && rating) return
      if (data.score===null) {if (rating) tx.delete(rating)}
      else {
        check(Number.isInteger(data.score) && data.score>=1 && data.score<=10)
        save(rating || make("ratings"),{entry:row.id,user:uid,score:data.score})
      }
    }
  }
  switch (action) {
    case "profile": {
      check(typeof b.name==="string" && b.name.trim() && typeof b.status==="string")
      const fields = {name:b.name.trim(),status:b.status,favoriteIds:titles(JSON.parse(b.favorites),100)}
      for (const kind of ["avatar","banner"]) {
        let files = []
        try {
          files = event.findUploadedFiles(kind)
        } catch (error) {
          // PocketBase raises http.ErrMissingFile for an unchanged image.
          if (!String(error).endsWith("http: no such file")) throw error
        }
        check(files.length<=1)
        if (files.length) fields[kind]=files[0]
        else if (b[kind]==="remove") fields[kind]=null
      }
      save(profile,fields)
      break
    }
    case "tonight":
      before(b.expected,library.getString("tonightId") || null)
      library.set("tonightId",b.movieId===null?"":title(b.movieId));break
    case "create": case "delete": case "membership": collection(b,false);break
    case "remove": case "entry": entry(b,false);break
    case "import":
      check(Array.isArray(b.items) && b.items.length<=100)
      for (const item of b.items) {
        if (item.movieId) entry(item,true)
        else collection(item,true)
      }
      if (b.tonightId && !library.getString("tonightId")) library.set("tonightId",title(b.tonightId))
      break
    default: check(false)
  }
}

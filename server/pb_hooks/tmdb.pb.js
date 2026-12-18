routerAdd("POST","/api/cine/tmdb", e => {
  const {path,params} = e.requestInfo().body
  const invalid = () => { throw new BadRequestError("Invalid catalog request") }
  if (typeof path!=="string" || !params || typeof params!=="object" || Array.isArray(params)) invalid()
  const search = /^\/search\/(movie|tv|multi)$/.test(path)
  const discover = /^\/discover\/(movie|tv)$/.test(path)
  const details = /^\/(movie|tv)\/[1-9][0-9]{0,11}(\/(external_ids|recommendations))?$/.test(path)
  if (!search && !discover && !details && !/^\/genre\/(movie|tv)\/list$/.test(path) && path!=="/trending/movie/week") invalid()
  const allowed = {}
  if (search || discover) {
    allowed.page = /^[1-9][0-9]{0,2}$/
    allowed.include_adult = /^false$/
    if (path.endsWith("/tv")) allowed.first_air_date_year = /^[12][0-9]{3}$/
    if (path.endsWith("/movie")) allowed[search?"year":"primary_release_year"] = /^[12][0-9]{3}$/
  }
  if (search) {allowed.query = /^[^\x00-\x1f]{1,250}$/; if (!params.query) invalid()}
  if (discover) {
    allowed["vote_count.gte"] = /^[0-9]{1,6}$/
    allowed.with_genres = /^[1-9][0-9]{0,6}$/
    allowed.sort_by = /^popularity\.desc$/
  }
  const query = ["language=ru-RU","include_adult=false"]
  for (const key of Object.keys(params).sort()) {
    const value = params[key]
    if (!Object.prototype.hasOwnProperty.call(allowed,key) ||
        !["string","number"].includes(typeof value) || !allowed[key].test(String(value)) ||
        (key==="page" && Number(value)>500)) invalid()
    if (key!=="include_adult") query.push(key+"="+encodeURIComponent(value))
  }
  const url = path+"?"+query.join("&")
  const store = $app.store()
  const now = Date.now()
  function take(key, limit) {
    let allowed = false
    store.setFunc(key, old => {
      const current = old && old.until > now ? old : {until:now+60000,count:0}
      allowed = current.count < limit
      return allowed ? {until:current.until,count:current.count+1} : current
    })
    return allowed
  }
  if (!take("cine-rate-"+e.auth.id,120)) return e.json(429,{code:"rate_limited"})
  // 64 fixed slots. Compare the full digest on collisions.
  const hash = $security.sha256(url)
  const slot = "cine-catalog-"+(parseInt(hash.slice(0,4),16)%64)
  const cached = store.get(slot)
  if (cached && cached.hash===hash && cached.expiry>now) return e.json(200,JSON.parse(cached.body))
  const test = $os.getenv("CINE_TEST")==="1"
  const token = test?"fixture":$os.getenv("TMDB_READ_TOKEN")
  if (!token) return e.json(503,{code:"missing_key"})
  if (!take("cine-upstream",200)) return e.json(429,{code:"rate_limited"})
  let result
  try {
    result = $http.send({method:"GET",url:(test?"http://127.0.0.1:18092":"https://api.themoviedb.org/3")+url,
      headers:{Authorization:"Bearer "+token,Accept:"application/json"},timeout:20})
  } catch (error) {
    return e.json(502,{code:/timeout|deadline/i.test(String(error))?"timeout":"upstream"})
  }
  const status = result.statusCode
  if (status===404) return e.json(404,{code:"not_found"})
  if (status===429) return e.json(429,{code:"rate_limited"})
  if (status===401 || status===403) return e.json(502,{code:"rejected"})
  if (status!==200 || !result.json || result.body.length>2097152) return e.json(502,{code:"upstream"})
  if (result.body.length<=262144) store.set(slot,{hash,expiry:now+1800000,body:JSON.stringify(result.json)})
  return e.json(200,result.json)
},$apis.requireAuth("users"),$apis.bodyLimit(4096))

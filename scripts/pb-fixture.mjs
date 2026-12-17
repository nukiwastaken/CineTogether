import { spawn } from "node:child_process";
import PocketBase, { BaseAuthStore } from "pocketbase";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { resolve } from "node:path";
export async function fixture(port=18090) {
  const dir=mkdtempSync(resolve("server/test-"));
  const host="127.0.0.1:"+port;
  const client=()=>new PocketBase("http://"+host,new BaseAuthStore());
  let child;
  async function start(){
    child=spawn("./bin/pocketbase.exe",["serve","--http="+host,"--dir="+dir,"--hooksDir=pb_hooks","--migrationsDir=pb_migrations","--dev=false"],{cwd:"server",windowsHide:true,env:{...process.env,CINE_TEST:"1",TMDB_READ_TOKEN:""}});
    child.stderr.pipe(process.stderr);
    child.stdout.on("data",d=>{if(process.env.PB_DEBUG)console.log(String(d).replace(/#\/pbinstal[^\s]+/g,"[hidden]"))});
    for(let i=0;i<80;i++){
      await new Promise(r=>setTimeout(r,100));
      if(child.exitCode!==null) throw Error("PB exited");
      try {await client().health.check();return} catch {}
    }
    child.kill();throw Error("PB startup timeout")
  }
  async function stop(){const done=once(child,"exit");child.kill();await done}
  await start();
  return {start,stop,client,dir}
}
export const post=(pb,action,body={})=>pb.send("/api/cine/"+action,{method:"POST",body,requestKey:null});
export async function register(pb,username,password){
  await post(pb,"register",{username,password});
  return pb.collection("users").authWithPassword(username,password)
}

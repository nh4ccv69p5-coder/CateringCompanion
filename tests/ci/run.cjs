const { createServer } = require("node:http");
const { readFile, readdir } = require("node:fs/promises");
const { resolve, join } = require("node:path");
const { spawn } = require("node:child_process");

const root = resolve(__dirname, "../..");
const types = {js:"text/javascript; charset=utf-8",css:"text/css; charset=utf-8",html:"text/html; charset=utf-8"};
const github = process.env.GITHUB_ACTIONS === "true";

async function runBrowserTest(file, url) {
  return new Promise((resolveExit,reject)=>{
    const child=spawn(process.execPath,[join(root,"tests",file)],{
      cwd:root,stdio:"inherit",
      env:{...process.env,CC_URL:url,NODE_PATH:join(__dirname,"node_modules"),TZ:"Europe/Berlin"}
    });
    const timer=setTimeout(()=>{console.error(`${file}: Zeitlimit überschritten`);child.kill("SIGKILL");},90000);
    child.once("error",error=>{clearTimeout(timer);reject(error);});
    child.once("exit",(code,signal)=>{clearTimeout(timer);resolveExit(code===0&&!signal);});
  });
}

async function main(){
  const files=(await readdir(join(root,"tests"))).filter(n=>/^[a-z0-9][a-z0-9-]*\.browser\.cjs$/u.test(n)).sort();
  if(!files.includes("five-events.browser.cjs"))throw new Error("Fünf-Event-Regression fehlt.");
  const assets=new Map([["/","index.html"]]);
  for(const name of await readdir(root)){
    if(/^[a-z0-9][a-z0-9-]*\.(?:html|css|js)$/u.test(name))assets.set("/"+name,name);
  }
  const server=createServer(async(req,res)=>{
    const file=assets.get(req.url);
    if(!file){res.writeHead(404).end();return;}
    try{
      const data=await readFile(join(root,file));
      res.writeHead(200,{"Content-Type":types[file.split(".").at(-1)],"Cache-Control":"no-store"}).end(data);
    }catch{res.writeHead(500).end();}
  });
  await new Promise((done,fail)=>{server.once("error",fail);server.listen(0,"127.0.0.1",done);});
  const failed=[];
  try{
    const url=`http://127.0.0.1:${server.address().port}`;
    for(const file of files){
      console.log(github?`::group::${file}`:`\n=== ${file} ===`);
      try{if(!await runBrowserTest(file,url))failed.push(file);}
      catch(error){console.error(error);failed.push(file);}
      finally{if(github)console.log("::endgroup::");}
    }
  }finally{await new Promise(done=>server.close(done));}
  console.log(`${files.length-failed.length}/${files.length} Browser-Szenarien bestanden.`);
  if(failed.length){
    console.error(`${github?"::error::":""}Fehlgeschlagene Szenarien: ${failed.join(", ")}`);
    process.exitCode=1;
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});

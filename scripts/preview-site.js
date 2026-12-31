// Preview serves only the built public directory. It never loads .env.local or
// sends emails. UI tests intercept requests; live delivery is a staging check.
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const root=path.resolve(__dirname,'../public');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.pdf':'application/pdf','.json':'application/json','.xml':'application/xml','.txt':'text/plain'};
const port=Number(process.env.PORT||3026);
http.createServer(async(req,res)=>{
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  const url=new URL(req.url,'http://localhost');
  if(url.pathname.startsWith('/api/')){res.writeHead(503,{'Content-Type':'application/json'});return res.end(JSON.stringify({message:'Email delivery is not enabled in this local preview. Please try again on the live website.'}));}
  try{
    let name=decodeURIComponent(url.pathname).replace(/^\/+/,'');
    if(name==='services')name='coaching';
    if(!name)name='index.html';else if(!path.extname(name))name=name.replace(/\/$/,'')+'.html';
    const file=path.resolve(root,name);if(!file.startsWith(root+path.sep))throw Error('Invalid path');
    const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file).toLowerCase()]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
  }catch{res.writeHead(404,{'Content-Type':'text/plain'});res.end('Page not found');}
}).listen(port,'127.0.0.1',()=>console.log(`Ashley Miller preview: http://127.0.0.1:${port}`));

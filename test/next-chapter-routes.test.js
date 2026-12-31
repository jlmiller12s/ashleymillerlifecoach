const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {buildEditions}=require('../scripts/build-editions');
test('built confirmation and unsubscribe routes resolve as real clean-URL files',async()=>{
 const base=path.resolve(__dirname,'../tmp');await fs.mkdir(base,{recursive:true});
 const output=await fs.mkdtemp(path.join(base,'nce-route-test-'));
 try{await buildEditions(output);
 for(const action of ['confirm','unsubscribe']){const html=await fs.readFile(path.join(output,'the-edit',action+'.html'),'utf8');assert.ok(html.includes('data-edit-action="'+action+'"'));}
 const page=await fs.readFile(path.join(output,'the-edit/001.html'),'utf8');
 assert.match(page,/name="lastName"[^>]*required/);
 const config=require('../vercel.json');assert.ok(!config.rewrites.some(r=>['/the-edit/confirm','/the-edit/unsubscribe'].includes(r.source)));
 }finally{assert.ok(path.resolve(output).startsWith(base+path.sep));await fs.rm(output,{recursive:true});}
});

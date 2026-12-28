import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {zip,unzip} from '../public/zip.js';
const files=[{name:'A life.md',text:'# héllo\n'},{name:'日本.md',text:'x'.repeat(5000)}];
test('a download reads back',async()=>assert.deepEqual(await unzip(zip(new Set(files).values())),files));
test('other tools can open it, and theirs can be read',async t=>{
 const d=mkdtempSync(join(tmpdir(),'harada-')),f=join(d,'a.zip');writeFileSync(f,Buffer.from(await zip(files).arrayBuffer()));
 const py="import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;o=zipfile.ZipFile(sys.argv[1]+'2','w',zipfile.ZIP_DEFLATED);[o.writestr('x/'+n,z.read(n)) for n in z.namelist()];o.close()";
 try{execFileSync('python3',['-c',py,f])}catch(e){if(e.code==='ENOENT')return t.skip('needs Python');throw e}
 assert.deepEqual(await unzip(new Blob([readFileSync(f+'2')])),files);
});

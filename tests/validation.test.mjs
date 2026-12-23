import test from 'node:test';
import assert from 'node:assert/strict';
import {uploadSchema,songSchema} from '../lib/validation.ts';
test('upload validation rejects unsafe types and excessive sizes',()=>{
 assert.equal(uploadSchema.safeParse({type:'audio/mpeg',size:100,kind:'audio'}).success,true);
 assert.equal(uploadSchema.safeParse({type:'text/html',size:100,kind:'image'}).success,false);
 assert.equal(uploadSchema.safeParse({type:'image/png',size:6*1024*1024,kind:'image'}).success,false);
});
test('song validation rejects invalid storage keys',()=>{
 assert.equal(songSchema.safeParse({title:'Track',artist:'Artist',audioKey:'../../secret',duration:30,fileSize:100,mimeType:'audio/mpeg',contentHash:'a'.repeat(64)}).success,false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {signSession,validSession,equalSecret} from '../lib/session.mjs';
const secret='a'.repeat(32);
test('signed sessions expire and reject tampering',()=>{
 const token=signSession(2000,secret);
 assert.equal(validSession(token,secret,1000),true);
 assert.equal(validSession(token,secret,2000),false);
 assert.equal(validSession(token.replace('2000','9000'),secret,1000),false);
 assert.equal(validSession(token,'b'.repeat(32),1000),false);
 assert.equal(validSession(token+'.extra',secret,1000),false);
});
test('weak secrets and invalid tokens fail closed',()=>{
 assert.throws(()=>signSession(1000,'short'));
 assert.equal(validSession('garbage','short'),false);
 assert.equal(equalSecret('admin','admin'),true);
 assert.equal(equalSecret('admin','other'),false);
});

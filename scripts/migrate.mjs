import pg from 'pg';
import {readFile} from 'node:fs/promises';
try{process.loadEnvFile('.env.local')}catch{}
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required');
const client=new pg.Client({connectionString:process.env.DATABASE_URL});
await client.connect();
try{
 await client.query('BEGIN');
 await client.query('SELECT pg_advisory_xact_lock(748291)');
 await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())');
 for(const name of ['0001_initial.sql','0002_rate_limits.sql']){
 if(!(await client.query('SELECT 1 FROM schema_migrations WHERE name=$1',[name])).rowCount){
  await client.query(await readFile(new URL('../db/'+name,import.meta.url),'utf8'));
  await client.query('INSERT INTO schema_migrations(name) VALUES($1)',[name]);
 }
 }
 await client.query('COMMIT');
 console.log('Migrations applied');
}catch(e){await client.query('ROLLBACK');throw e}finally{await client.end()}

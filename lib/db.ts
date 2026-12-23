import {Pool} from 'pg';
import {drizzle} from 'drizzle-orm/node-postgres';
import * as schema from '../db/schema';
let pool:Pool|undefined;
export function database(){
 if(!process.env.DATABASE_URL) throw new Error('Database is not configured');
 pool??=new Pool({connectionString:process.env.DATABASE_URL,max:3});
 return drizzle(pool,{schema});
}

import {createHmac} from 'node:crypto';
import {sql} from 'drizzle-orm';
import {database} from './db';
export async function rateLimited(req:Request,kind:string,max:number){
 const secret=process.env.ADMIN_SESSION_SECRET;
 if(!secret||secret.length<32)throw new Error('Rate limiting is not configured');
 const ip=(req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')||'local').split(',')[0].trim();
 const key=kind+':'+createHmac('sha256',secret).update(ip).digest('hex');
 const result=await database().execute(sql`INSERT INTO rate_limits(key,hits,expires_at) VALUES(${key},1,now()+interval '1 minute')
 ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN rate_limits.expires_at<now() THEN 1 ELSE rate_limits.hits+1 END,
 expires_at=CASE WHEN rate_limits.expires_at<now() THEN now()+interval '1 minute' ELSE rate_limits.expires_at END RETURNING hits`);
 return Number(result.rows[0]?.hits)>max;
}

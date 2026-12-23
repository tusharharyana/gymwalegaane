import {cookies} from 'next/headers';
import {equalSecret,signSession,validSession} from './session.mjs';
const cookie='gym_admin';
export function credentials(u:string,p:string){return !!process.env.ADMIN_PASSWORD&&equalSecret(u,process.env.ADMIN_USERNAME||'admin')&&equalSecret(p,process.env.ADMIN_PASSWORD)}
export async function login(){const token=signSession(Date.now()+8*3600000,process.env.ADMIN_SESSION_SECRET);(await cookies()).set(cookie,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:28800})}
export async function authenticated(){return validSession((await cookies()).get(cookie)?.value||'',process.env.ADMIN_SESSION_SECRET)}
export async function logout(){(await cookies()).delete(cookie)}
export function sameOrigin(req:Request){const origin=req.headers.get('origin');if(!origin)return false;try{return new URL(origin).origin===new URL(process.env.NEXT_PUBLIC_APP_URL||req.url).origin}catch{return false}}

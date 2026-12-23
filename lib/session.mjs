import {createHmac,timingSafeEqual} from 'node:crypto';
export function equalSecret(a,b){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
export function signSession(exp,secret){if(!secret||secret.length<32)throw Error('Session secret must contain at least 32 characters');const value=String(exp);return value+'.'+createHmac('sha256',secret).update(value).digest('base64url')}
export function validSession(token,secret,now=Date.now()){
 try{const [exp,sig,extra]=token.split('.');return !extra&&!!exp&&/^\d+$/.test(exp)&&Number(exp)>now&&equalSecret(signSession(exp,secret),token)}catch{return false}
}

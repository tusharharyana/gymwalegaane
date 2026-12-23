export async function metadata(file:File){
 const data=new Uint8Array(await file.slice(0,2*1024*1024).arrayBuffer());
 let title=file.name.replace(/\.[^.]+$/,''),artist='',album='',image:Blob|undefined;
 const decode=(b:Uint8Array,enc:number)=>new TextDecoder(enc===1?'utf-16':enc===2?'utf-16be':enc===3?'utf-8':'iso-8859-1').decode(b).replace(/\0/g,'').trim();
 const sync=(b:Uint8Array,i:number)=>(b[i]&127)*2097152+(b[i+1]&127)*16384+(b[i+2]&127)*128+(b[i+3]&127);
 if(data[0]===73&&data[1]===68&&data[2]===51){
  const version=data[3];let end=Math.min(data.length,10+sync(data,6));
  for(let i=10;i+10<end;){const id=String.fromCharCode(...data.slice(i,i+4));const size=version===4?sync(data,i+4):new DataView(data.buffer).getUint32(i+4);if(!/^[A-Z0-9]{4}$/.test(id)||size<1||i+10+size>end)break;
   const b=data.slice(i+10,i+10+size);if(id==='TIT2')title=decode(b.slice(1),b[0])||title;if(id==='TPE1')artist=decode(b.slice(1),b[0]);if(id==='TALB')album=decode(b.slice(1),b[0]);
   if(id==='APIC'){let j=1;while(j<b.length&&b[j])j++;const mime=new TextDecoder().decode(b.slice(1,j));j+=2;const wide=b[0]===1||b[0]===2;if(wide){while(j+1<b.length&&(b[j]||b[j+1]))j+=2;j+=2}else{while(j<b.length&&b[j])j++;j++}if(['image/jpeg','image/png','image/webp'].includes(mime)&&j<b.length)image=new Blob([b.slice(j)],{type:mime})}
   i+=10+size;
  }
 }
 const url=URL.createObjectURL(file);
 const duration=await new Promise<number>(resolve=>{const a=new Audio();const done=(n:number)=>{clearTimeout(timer);a.removeAttribute('src');a.load();resolve(n)};const timer=setTimeout(()=>done(0),10000);a.onloadedmetadata=()=>done(Number.isFinite(a.duration)?Math.ceil(a.duration):0);a.onerror=()=>done(0);a.src=url});
 URL.revokeObjectURL(url);
 return {title,artist,album,image,duration};
}

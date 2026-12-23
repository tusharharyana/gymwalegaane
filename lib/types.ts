export type Song={id:string;title:string;artist:string;album:string|null;description:string|null;audioKey:string;coverKey:string|null;duration:number;fileSize:number;mimeType:string;contentHash:string;playCount:number;isFeatured:boolean;status:string;categoryIds:string[];createdAt:string};
export type Category={id:string;name:string;description:string|null;coverKey:string|null;isActive:boolean};
export type Playlist={id:string;name:string;description:string|null;coverKey:string|null;isFeatured:boolean;status:string;songIds:string[]};
export type Catalog={songs:Song[];categories:Category[];playlists:Playlist[]};
export const empty:Catalog={songs:[],categories:[],playlists:[]};
export const time=(s:number)=>`${Math.floor((s||0)/60)}:${String(Math.floor((s||0)%60)).padStart(2,'0')}`;

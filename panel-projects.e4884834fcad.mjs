const dbName='adigunpanelmaster.private-zip.v1';
export function encode(bytes){
  const chunks=[];
  for(let i=0;i<bytes.length;i+=32768)chunks.push(String.fromCharCode(...bytes.subarray(i,i+32768)));
  return btoa(chunks.join(''));
}
export function decode(value){
  return Uint8Array.from(atob(value),c=>c.charCodeAt(0));
}
export function compare(bytes,reopened){
  if(bytes.length!==reopened.length||bytes.some((v,i)=>v!==reopened[i]))throw Error('save-failed');
}
function openStore(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(dbName,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('files',{keyPath:['owner','id']});
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>resolve(req.result);
  });
}
async function transaction(mode,start){
  const db=await openStore();
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('files',mode);
      tx.onabort=()=>reject(Error('project-conflict'));
      const req=start(tx.objectStore('files'),tx);
      tx.oncomplete=()=>resolve(req.result);
    });
  }finally{db.close()}
}
export async function browserProjects({owner,vault}){
  if(!owner||!/^[a-f0-9]{64}$/.test(vault))throw Error('session-ended');
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(vault.match(/../g),c=>parseInt(c,16)),'AES-GCM',false,['encrypt','decrypt']);
  const params=(id,iv)=>({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(owner+'/'+id)});
  async function read(id){
    const row=await transaction('readonly',s=>s.get([owner,id]));
    if(!row)throw Error('project-conflict');
    const plain=await crypto.subtle.decrypt(params(id,row.iv),key,row.data);
    return JSON.parse(new TextDecoder().decode(plain));
  }
  async function write(row){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const next={...row,revision:row.revision+1};
    const data=await crypto.subtle.encrypt(params(row.id,iv),key,new TextEncoder().encode(JSON.stringify(next)));
    await transaction('readwrite',(s,tx)=>{
      const req=s.get([owner,row.id]);
      req.onsuccess=()=>{
        if((req.result?.revision??0)!==row.revision){tx.abort();return}
        s.put({id:row.id,owner,iv,data,revision:next.revision});
      };
      return req;
    });
    const check=await read(row.id);
    if(check.revision!==next.revision||check.archive!==row.archive||check.name!==row.name)throw Error('save-failed');
    return check;
  }
  return {
    read,write,
    async list(){
      const ids=await transaction('readonly',s=>s.getAllKeys(IDBKeyRange.bound([owner],[owner,[]])));
      const files=[];
      for(const [,id] of ids){
        const {name,revision}=await read(id);
        files.push({id,name,revision});
      }
      return files;
    },
  };
}
export async function deviceFile(bytes,name){
  const filename=name.replace(/[\\/:*?"<>|]/g,'-')+'.zip';
  if(window.showSaveFilePicker){
    const handle=await showSaveFilePicker({suggestedName:filename,types:[{description:'PanelMaster ZIP',accept:{'application/zip':['.zip']}}]});
    const sink=await handle.createWritable();
    await sink.write(bytes);await sink.close();
    compare(bytes,new Uint8Array(await (await handle.getFile()).arrayBuffer()));
    return true;
  }
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));
  link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  return false;
}

const legacy = /^\/?images\/(?:antharas|baium|core|default|frintezza|orfen2?|queen-ant|valakas|zaken)\.jpg$/i
export function normalizeImage(value){
 if(!value||legacy.test(value))return null
 try{
  const u=new URL(value,location.origin)
  if(u.origin===location.origin&&legacy.test(u.pathname)&&!u.search&&!u.hash)return null
 }catch{return null}
 return value
}
export function profile(b={}){
 return {trackDrop:b.trackDrop??true,dropLabel:b.dropLabel||'Drop',mentionRoleId:b.mentionRoleId??null,
 imageUrl:normalizeImage(b.imageUrl),imageDisplayMode:b.imageDisplayMode||'thumbnail',embedColor:b.embedColor||'#9b59b6',
 location:b.location||null,notes:b.notes||null}
}

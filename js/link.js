/* Shared WebRTC pairing helpers for the Director's Monitor (no server: offer/answer travel as QR codes or copied text). */
(()=>{
const ICE={iceServers:[{urls:'stun:stun.l.google.com:19302'}]};
const b64=u=>{let s='';u.forEach(x=>s+=String.fromCharCode(x));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function enc(obj){
  const st=new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return b64(new Uint8Array(await new Response(st).arrayBuffer()));
}
async function dec(text){
  const m=String(text).trim().match(/[#&?]o=([\w-]+)|[#&?]a=([\w-]+)|^([\w-]+)$/);if(!m)throw new Error('Not a CineCam link code');
  const st=new Blob([unb64(m[1]||m[2]||m[3])]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return JSON.parse(await new Response(st).text());
}
/* Drop optional RTP header extensions (keeps MID, needed for demux) to keep the QR small. */
const slim=sdp=>sdp.split('\r\n').filter(l=>!l.startsWith('a=extmap:')||l.includes('sdes:mid')).filter(l=>!/^a=candidate:.* tcp /.test(l)).join('\r\n');
const iceDone=pc=>new Promise(res=>{if(pc.iceGatheringState==='complete')return res();const t=setTimeout(res,3000);
  pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);res()}})});
/* Prefer H.264 (hardware encoder on phones) then VP8; nothing else, to keep the SDP short. */
function preferCodecs(tr){
  try{const c=(RTCRtpReceiver.getCapabilities('video')||RTCRtpSender.getCapabilities('video')).codecs,h=c.filter(x=>x.mimeType==='video/H264'&&/packetization-mode=1/.test(x.sdpFmtpLine||'')),v=c.filter(x=>x.mimeType==='video/VP8');
    const pick=[...h.filter(x=>/42e01f/.test(x.sdpFmtpLine)).slice(0,1),...(h.length&&!h.some(x=>/42e01f/.test(x.sdpFmtpLine))?h.slice(0,1):[]),...v.slice(0,1)];
    if(pick.length&&tr.setCodecPreferences)tr.setCodecPreferences(pick)}catch(e){}
}
window.LINK={ICE,enc,dec,slim,iceDone,preferCodecs};
})();

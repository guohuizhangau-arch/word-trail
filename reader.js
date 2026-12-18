const reader=(()=>{
 const audio=new Audio(),synth=window.speechSynthesis;
 audio.hidden=true;document.body.append(audio);
 const pick=document.querySelector('#tone'),notice=document.querySelector('#notice,#sound');
 let seq=0,voice=null;
 function refresh(){
  let saved=pick.value;try{saved=localStorage.getItem('koala.voice.2')||saved}catch{}
  pick.replaceChildren(new Option('阳光女声 · 美音','bright'),new Option('柔和慢读 · 美音','gentle'),new Option('澳音优先 · 系统','au'));
  for(const v of synth?.getVoices()||[])if(/^en/i.test(v.lang))pick.add(new Option(v.name+' · '+v.lang,v.voiceURI));
  if([...pick.options].some(o=>o.value===saved))pick.value=saved;
 }
 refresh();synth?.addEventListener('voiceschanged',refresh);
 function cancel(){seq++;audio.onended=audio.onerror=null;audio.pause();synth?.cancel();notice.textContent=''}
 function read(text,slow=false,end=()=>{},failed=()=>{notice.textContent='语音不可用，请切换声音或检查网络。'}){
  cancel();const id=seq;let fallback=false,ended=false;
  function done(cb){if(seq===id&&!ended){ended=true;cb()}}
  function system(){if(id!==seq||fallback||ended)return;fallback=true;audio.onerror=null;
   try{const vs=synth.getVoices().filter(v=>/^en/i.test(v.lang));const u=voice=new SpeechSynthesisUtterance(text);
    const selected=vs.find(v=>v.voiceURI===pick.value)||vs.find(v=>/natasha|karen|catherine/i.test(v.name)&&/^en.AU/i.test(v.lang))||vs.find(v=>/^en.AU/i.test(v.lang))||vs[0];
    if(selected)u.voice=selected;u.lang=selected?.lang||'en-AU';u.rate=slow?.78:.97;u.pitch=1;u.onend=()=>done(end);u.onerror=()=>done(failed);synth.speak(u)
   }catch{done(failed)}}
  if(['bright','gentle'].includes(pick.value)&&typeof clips!=='undefined'&&Object.hasOwn(clips,text)){
    audio.src='voices/'+clips[text]+'.mp3';audio.playbackRate=slow?.79:pick.value==='gentle'?.89:1;audio.preservesPitch=true;
    audio.onended=()=>done(end);audio.onerror=system;audio.play().catch(system);
  }else system();
 }
 function preview(){if(typeof hush==='function')hush();read('Hi there! Ready to practise?')}
 pick.onchange=()=>{try{localStorage.setItem('koala.voice.2',pick.value)}catch{}preview()};document.querySelector('#previewVoice').onclick=preview;
 window.addEventListener('pagehide',cancel);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});return {read,cancel};
})();
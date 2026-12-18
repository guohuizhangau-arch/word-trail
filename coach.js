// Guided, on-device semantic matching. Only fixed lesson prompts go into the external link.
let engineReady;
async function loadMatcher(){
 const base=new URL('./engine/',location.href).href;
 ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=base;
 const response=await fetch(base+'vocab.txt');if(!response.ok)throw Error('vocabulary unavailable');
 const vocab=new Map((await response.text()).split(/\r?\n/).map((w,i)=>[w,i]));
 const net=await ort.InferenceSession.create(base+'embed.onnx',{executionProviders:['wasm']});
 function tokens(text){
  const ids=[101];
  for(let token of text.toLowerCase().replaceAll('’',"'").match(/[a-z0-9]+|[^\s]/g)||[]){
   const pieces=[];let start=0;
   while(start<token.length){let end=token.length,idx;
    while(end>start){idx=vocab.get((start?'##':'')+token.slice(start,end));if(idx!==undefined)break;end--}
    if(idx===undefined){pieces.splice(0,pieces.length,100);break}
    pieces.push(idx);start=end;
   }
   ids.push(...pieces);if(ids.length>=94)break;
  }
  return [...ids.slice(0,95),102];
 }
 async function encode(text){const ids=tokens(text),len=ids.length;
  const tensor=a=>new ort.Tensor('int64',BigInt64Array.from(a,BigInt),[1,len]);
  const res=await net.run({input_ids:tensor(ids),attention_mask:tensor(ids.map(()=>1)),token_type_ids:tensor(ids.map(()=>0))});
  const out=res[net.outputNames[0]],v=new Float32Array(384);out.data.forEach((x,i)=>v[i%384]+=x);out.dispose?.();const norm=Math.hypot(...v)||1;return v.map(x=>x/norm)
 }
 return async(a,b)=>{const va=await encode(a),vb=await encode(b);return va.reduce((acc,x,i)=>acc+x*vb[i],0)};
}
let step=0;
function coach(){layout(`<section class="panel"><small>${s.partner} · 练习两轮</small><h2>Try your own words</h2>
<p class="sub">输入英文回答。AI 在设备上比较意思，按场景接话，不是自由聊天或口语评分。首次加载约 34 MB，输入内容不上传。请用虚构信息。</p>
<div id="messages" aria-live="polite"></div><div id="status" role="status"></div>
<form onsubmit="event.preventDefault();reply()"><input maxlength="240" placeholder="Type your reply…" aria-label="英文回答" autocomplete="off" required><button class="gold">发送</button></form>
<div class="row"><button id="example" onclick="showExample()">💡 给我提示</button><button onclick="coach()">↻ 重来</button></div></section>
<section class="panel"><h2>自由对话 · ChatGPT ↗</h2><p class="sub">${adult?'':'家长操作，请陪孩子一起练习。'}会将本课预设任务带到 ChatGPT，不包含刚才的回答。可开启语音聊天。需要联网，可能需要登录。如果没带入任务，请复制下面的文字。</p><div class="row"><a class="gold" id="openChat" rel="noopener noreferrer" target="_blank">开始自由对话 ↗</a><button onclick="copyTask(this)">复制任务</button></div><details><summary>查看任务</summary><textarea readonly rows="5" aria-label="对话任务"></textarea></details></section>`,'ai');
 step=0;const task=instructions()+' Begin now with the opening line only.';$('textarea').value=task;$('#openChat').href='https://chatgpt.com/?q='+encodeURIComponent(task);message(s.lines[0][0]);hint();
}
function hint(){const el=$('#status');el.textContent=`${step/2+1}/2 · 试着表达：${s.lines[step+1][1]}`}
function showExample(){if(step<4){const x=s.lines[step+1][0];$('#status').textContent='试试这句：'+x;speak([x])}}
async function reply(){const input=$('form input'),button=$('form button'),text=input.value.trim();if(!text||button.disabled||step>=4)return;
 if(!/[a-z]/i.test(text)||/^help[.!?]?$/i.test(text))return showExample();
 const token=generation,target=s.lines[step+1][0];button.disabled=true;input.disabled=true;$('#example').disabled=true;input.value='';message(text,true);
 const status=$('#status');status.textContent='正在比较句意… 首次加载稍慢。';let score=0,offline=false,timer;
 try{
  if(!engineReady)engineReady=loadMatcher().catch(e=>{engineReady=null;throw e});
  score=await Promise.race([engineReady.then(match=>match(text,target)),new Promise((_,reject)=>{timer=setTimeout(reject,30000)})]);
 }catch{offline=true;score=text.toLowerCase().replace(/[^a-z0-9]/g,'')===target.toLowerCase().replace(/[^a-z0-9]/g,'')?1:0}finally{clearTimeout(timer)}
 if(token!==generation)return;
 const note=offline?'模型未加载，改用原句练习。':'AI 语义练习 · ';
 input.disabled=false;button.disabled=false;$('#example').disabled=false;
 if(score<.38){message('Could you say that another way?');status.textContent=note+'没匹配到示例，不一定说错了。可以试试：'+target;input.focus();return}
 const close=score<.76?'参考说法：'+target+' ':'';step+=2;
 if(step<4){message(s.lines[step][0]);hint();status.textContent=note+close+status.textContent;input.focus()}
 else{status.textContent=note+close+'两轮完成！换个情境：'+s.twist;$('form').hidden=true;$('#example').hidden=true;message('Nice work!')}
}

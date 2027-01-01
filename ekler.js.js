/* Ceyda & Yaman ek özellikler: sohbette fotoğraf, görüldü, birikim hedefi, XOX,
   bildirim kapatma, fotoğraf aynalama.
   index.html içinde </body> satırının hemen üstüne ekle:
   <script src="ekler.js"></script> */
(()=>{
  const q=s=>document.querySelector(s);
  const chat=q('#chat'),room=q('#sohbet'),input=q('#chatInput');

  const css=document.createElement('style');
  css.textContent=`
  #picBtn{width:40px;height:40px;padding:0;border-radius:50%;flex-shrink:0;display:grid;place-content:center}
  #chat li img.chat-pic{width:min(220px,60vw);max-height:280px;object-fit:cover;border-radius:12px;margin:0 0 4px;display:block;cursor:pointer}
  #chat li.me small::after{content:" ✓"}
  #chat li.me.seen small::after{content:" ✓✓"}
  #chat li.me.seen.last-seen small::after{content:" ✓✓ Görüldü"}
  .goal-card,.xox-card{margin-top:12px;display:flex;flex-direction:column;gap:8px}
  .xox-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:270px;width:100%;margin:0 auto}
  .xox-grid button{aspect-ratio:1;font-size:2rem;padding:0;line-height:1}`;
  document.head.append(css);

  /* ---------- 1. Sohbette fotoğraf ---------- */
  const file=el('input');file.type='file';file.accept='image/*';file.hidden=true;
  const picBtn=btn('📷',()=>file.click());picBtn.id='picBtn';picBtn.setAttribute('aria-label','Fotoğraf gönder');
  input.before(picBtn,file);
  file.onchange=async()=>{
    const f=file.files[0];if(!f)return;
    toast('📷 Gönderiliyor…');
    try{
      const pic=await shrink(f);
      if(await write('chat',newId(),{text:'📷 Fotoğraf',pic,by:me,t:Date.now()})){
        sfx('send');toast('📷 Fotoğraf gönderildi');notify('📷 Fotoğraf gönderdi');
      }else toast('Fotoğraf gönderilemedi');
    }catch(e){toast('Bu fotoğraf açılamadı')}
    file.value='';
  };

  function openPic(m){
    const date=new Date(m.t).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'});
    lbOrig={src:m.pic,cap:'',date,type:'image'};isMag=false;
    q('#lbMag').hidden=false;q('#lbMag').textContent='✨ Dergi Kapağı';
    q('#lbVid').pause();q('#lbVid').hidden=true;
    q('#lbImg').hidden=false;q('#lbImg').src=m.pic;q('#lbSave').href=m.pic;
    q('#lbCap').textContent=name(m.by)+' · '+date;
    q('#lightbox').hidden=false;
  }

  function showPics(){
    chat.querySelectorAll('li[data-id]').forEach(li=>{
      const m=data.chat[li.dataset.id];
      if(!m||!m.pic||li.querySelector('.chat-pic'))return;
      const span=li.querySelector('span'),img=el('img',null,'chat-pic');
      img.src=m.pic;img.alt='Fotoğraf';
      img.onload=()=>{if(room.scrollHeight-room.scrollTop-room.clientHeight<img.height+120)room.scrollTop=room.scrollHeight};
      let wait=null;
      /* tek dokunuş büyütür, çift dokunuş tepki seçiciyi açar */
      img.onclick=()=>{if(wait){clearTimeout(wait);wait=null;return}wait=setTimeout(()=>{wait=null;openPic(m)},340)};
      if(span.firstChild&&span.firstChild.nodeType===3)span.firstChild.replaceWith(img);else span.prepend(img);
    });
  }

  /* ---------- 2. Görüldü ---------- */
  let sent=0;
  function markRead(){
    if(!ready||room.hidden||document.hidden)return;
    const newest=Object.values(data.chat).filter(m=>m.by!==me).reduce((a,m)=>Math.max(a,m.t||0),0);
    const old=(data.meta['read'+me]||{}).t||0;
    if(newest>old&&newest!==sent){sent=newest;write('meta','read'+me,{t:newest})}
  }
  function showSeen(){
    const t=(data.meta['read'+(1-me)]||{}).t||0;let last=null;
    chat.querySelectorAll('li.me[data-id]').forEach(li=>{
      const seen=+li.dataset.t<=t;
      li.classList.toggle('seen',seen);li.classList.remove('last-seen');
      if(seen)last=li;
    });
    if(last)last.classList.add('last-seen');
  }
  const chatUpdate=()=>{showPics();showSeen();markRead()};
  new MutationObserver(chatUpdate).observe(chat,{childList:true});
  new MutationObserver(markRead).observe(room,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',markRead);

  /* ---------- 3. Ortak birikim hedefi ---------- */
  const goal=el('div',null,'card goal-card');
  goal.innerHTML=`
    <div class="meet-top"><b>🐷 Ortak Birikim</b><button type="button" id="goalEdit">Hedef</button></div>
    <div id="goalTitle"></div>
    <div class="ter-bar"><span id="goalFill" style="width:0"></span></div>
    <small id="goalLast"></small>
    <form id="goalSet" hidden>
      <input id="goalName" placeholder="Ne için? (tatil, hediye…)" maxlength="40" required style="width:100%">
      <div class="row"><input id="goalTarget" type="number" min="1" inputmode="numeric" placeholder="Hedef (₺)" required><button class="p">Kaydet</button></div>
    </form>
    <form id="goalAdd" class="row" style="margin:0" hidden>
      <input id="goalAmt" type="number" step="1" placeholder="Eklenen tutar (₺)" required><button class="p">Ekle</button>
    </form>`;
  q('#dqCard').after(goal);
  const tl=n=>Number(n).toLocaleString('tr-TR')+' ₺';
  function renderGoal(){
    const g=data.meta.goal;
    q('#goalAdd').hidden=!g;
    if(!g){q('#goalTitle').textContent='Henüz hedef yok.';q('#goalFill').style.width='0';q('#goalLast').textContent='';return}
    const pct=Math.max(0,Math.min(100,Math.round(g.saved/g.target*100)));
    q('#goalTitle').textContent=g.title+': '+tl(g.saved)+' / '+tl(g.target)+' (%'+pct+')'+(g.saved>=g.target?' 🎉':'');
    q('#goalFill').style.width=pct+'%';
    q('#goalLast').textContent=g.last?'Son: '+name(g.last.by)+' '+tl(g.last.amt):'Yanlış girersen eksi tutar ekle.';
  }
  q('#goalEdit').onclick=()=>{
    const g=data.meta.goal;q('#goalSet').hidden=!q('#goalSet').hidden;
    if(g){q('#goalName').value=g.title;q('#goalTarget').value=g.target}
  };
  q('#goalSet').onsubmit=async e=>{
    e.preventDefault();
    const title=q('#goalName').value.trim(),target=Number(q('#goalTarget').value),g=data.meta.goal||{};
    if(title&&target>0&&await write('meta','goal',{...g,title,target,saved:g.saved||0})){q('#goalSet').hidden=true;sfx('send');toast('🐷 Hedef kaydedildi')}
  };
  q('#goalAdd').onsubmit=async e=>{
    e.preventDefault();
    const amt=Number(q('#goalAmt').value),g=data.meta.goal;
    if(!g||!amt)return;
    if(await write('meta','goal',{...g,saved:g.saved+amt,last:{amt,by:me}})){q('#goalAmt').value='';sfx('send');toast('🐷 Kumbaraya işlendi')}
  };

  /* ---------- 4. XOX ---------- */
  const marks=['❤️','⭐'],lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const fresh=()=>({b:'---------',turn:0,start:0,score:[0,0]});
  const game=()=>data.meta.xox||fresh();
  const winner=b=>{const l=lines.find(([x,y,z])=>b[x]!=='-'&&b[x]===b[y]&&b[y]===b[z]);return l?+b[l[0]]:null};
  const box=el('div'),status=el('div'),grid=el('div',null,'xox-grid'),score=el('small'),card=el('div',null,'card xox-card');
  box.append(el('h2','XOX ❤️⭐'),card);
  status.style.fontWeight='800';
  const cells=Array.from({length:9},(_,i)=>btn('',async()=>{
    const g=game(),w=winner(g.b);
    if(w!==null||g.b[i]!=='-')return;
    if(g.turn!==me){toast('Sıra '+name(g.turn)+' tarafında');return}
    const b=g.b.slice(0,i)+me+g.b.slice(i+1),score=[...g.score];
    if(winner(b)!==null)score[me]++;
    if(await write('meta','xox',{...g,b,score,turn:1-me})){
      sfx('tap');
      if(g.b==='---------')notify('🎮 XOX başlattım, sıra sende');
    }
  }));
  grid.append(...cells);
  const again=btn('Yeni el',()=>{const g=game(),start=1-g.start;write('meta','xox',{b:'---------',turn:start,start,score:g.score})});
  card.append(status,grid,score,again);
  q('#oyun').append(box);
  function renderXox(){
    const g=game(),w=winner(g.b),full=!g.b.includes('-');
    cells.forEach((c,i)=>{c.textContent=g.b[i]==='-'?'':marks[+g.b[i]]});
    status.textContent=w!==null?marks[w]+' '+name(w)+' kazandı!':full?'Berabere 🤝':'Sıra: '+marks[g.turn]+' '+name(g.turn);
    score.textContent=name(0)+' '+g.score[0]+' - '+g.score[1]+' '+name(1);
    again.hidden=w===null&&!full;
  }

  /* ---------- 5. Bildirimleri kapat ---------- */
  const pushBtn=q('#push'),info=t=>q('#pushState').textContent=t;
  if(get('pushOff'))refreshed=true; /* kapatıldıysa "abonelik düştü" uyarısı çıkmasın */
  const openPush=pushBtn.onclick;
  pushBtn.onclick=async e=>{put('pushOff',0);await openPush.call(pushBtn,e)};
  const offBtn=btn('Bu telefonda bildirimleri kapat',async()=>{
    if(!ready){info('Bağlantı bekleniyor, tekrar dene.');return}
    try{
      const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();
      const sub=reg&&reg.pushManager&&await reg.pushManager.getSubscription();
      if(sub)await sub.unsubscribe();
      if(await write('meta','device'+role(),null)){put('pushOff',1);refreshed=true;info('Bildirimler kapalı 🔕');toast('🔕 Bildirimler kapatıldı')}
      else info('Kapatılamadı, tekrar dene.');
    }catch(e){info('Kapatılamadı: '+e.message)}
  });
  offBtn.style.cssText='width:100%;margin-top:8px';
  pushBtn.after(offBtn);

  /* ---------- 6. Selfie düzeltme: yüklerken fotoğrafı aynala ---------- */
  const normalShrink=shrink;
  shrink=async f=>{
    if(!get('mirror'))return normalShrink(f);
    const bm=await createImageBitmap(f),c=el('canvas');c.width=bm.width;c.height=bm.height;
    const x=c.getContext('2d');x.translate(c.width,0);x.scale(-1,1);x.drawImage(bm,0,0);
    return normalShrink(c);
  };
  const mirrorBtn=btn('',()=>{put('mirror',get('mirror')?0:1);mirrorText();sfx('tap')});
  const mirrorText=()=>mirrorBtn.textContent=get('mirror')?'🪞 Fotoğrafı ters çevir: AÇIK':'🪞 Fotoğrafı ters çevir: KAPALI';
  mirrorBtn.style.cssText='width:100%;margin-bottom:12px';
  mirrorText();
  q('#usFile').closest('label').before(mirrorBtn);

  /* ---------- mevcut çizim döngüsüne bağla ---------- */
  const prev=extra;
  extra=function(){prev();renderGoal();renderXox();showSeen()};
  renderGoal();renderXox();chatUpdate();
})();

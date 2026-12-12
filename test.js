(() => {
  const allowedDomains = new Set([
    'vivosports.live',
    'www.vivosports.live',
    'thwxhx.github.io',
    'www.prepzo.online'
  ]);
  if (!allowedDomains.has(window.location.hostname)) {
    document.documentElement.replaceChildren();
    throw new Error('Unauthorized domain.');
  }

  const root=document.querySelector('#widget-container');
  const endpoint=new URL(root.dataset.source,location.href);
  const list=root.querySelector('.fixture-list'), socials=root.querySelector('.fixture-socials');
  const note=root.querySelector('[role=status]');
  const timeFormat=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'});
  let rows=null,sport='all',day=0,signature='',busy=false;
  function sportDay(value) {
    const date=new Date(value);
    if(date.getHours()<5) date.setDate(date.getDate()-1);
    return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
  }
  function state(m,now) {
    const start=Date.parse(m.start),end=Date.parse(m.end);
    const status=m.status || (now<start?'Scheduled':now<end?'Live Now':'Full Time');
    const upcoming=['Scheduled','Time TBD'].includes(status);
    const done=m.finished || ['Cancelled','Full Time','After extra time','After penalties','Abandoned','Awarded','Walkover'].includes(status);
    const held=['Postponed','Delayed','Interrupted','Suspended'].includes(status);
    return {closed:m.expires!=null && now>=m.expires,status,upcoming,rank:done?3:held?2:upcoming?1:0};
  }
  function el(tag,cls,text) {
    const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;
  }
  function team(name,url) {
    const box=el('div','team');
    const initials=el('span','crest',name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join(''));
    if(url){const img=el('img','crest');img.src=url;img.alt='';img.onerror=()=>img.replaceWith(initials);box.append(img);}else box.append(initials);
    box.append(el('span','team-name',name));return box;
  }
  function card(m,s,delay) {
    const a=el(s.closed?'article':'a','fixture-card match-card enter');if(!s.closed)a.href=new URL(m.link,endpoint);else a.title='Match link closed';a.target='_blank';a.rel='noopener noreferrer';a.style.setProperty('--delay',delay+'ms');
    const mid=el('div','score-time');
    const badge=el('span','status-badge '+(s.upcoming?'live':s.rank===0?'live-active':''),s.status);
    if(s.upcoming && Date.parse(m.start)>Date.now()) badge.dataset.countdown=m.start;
    mid.append(el('strong','score-text',(s.upcoming?timeFormat.format(new Date(m.start)):Number.isInteger(m.elapsed)?m.elapsed+'′':s.rank===0?'Match Started':'')),badge);
    const top=el('div','match-main');top.append(team(m.home,m.homeLogo),mid,team(m.away,m.awayLogo));
    const bottom=el('div','match-footer');bottom.append(el('span','footer-left',m.competition),el('span','footer-center','VivoSports'),el('span','footer-right',m.round));
    a.append(top,bottom);return a;
  }
  function render() {
    if(!rows || document.documentElement.classList.contains('v-intro')) return;
    const now=Date.now(),today=sportDay(now);
    const selected=rows.filter(m=>(sport==='all'||m.sport===sport)&&sportDay(m.start)-today===day)
      .map(m=>({m,s:state(m,now)})).sort((a,b)=>a.s.rank-b.s.rank || Date.parse(a.m.start)-Date.parse(b.m.start));
    const key=JSON.stringify([sport,day,selected]);
    if(key!==signature) {
      signature=key;
      const step=Math.min(55,360/Math.max(1,selected.length));
      const focused=document.activeElement?.closest('.fixture-card')?.dataset.id;
      list.replaceChildren(...selected.map(({m,s},i)=>{const a=card(m,s,i*step);a.dataset.id=m.id;return a;}));
      if(focused) Array.from(list.children).find(a=>a.dataset.id===focused)?.focus({preventScroll:true});
      note.textContent=''; list.hidden=!selected.length; root.querySelector('#empty-message').hidden=Boolean(selected.length);
      socials.hidden=false;socials.style.setProperty('--delay',((selected.length? (selected.length-1)*step+220:0))+'ms');
      socials.classList.remove('enter');void socials.offsetWidth;socials.classList.add('enter');
    }
    for(const badge of list.querySelectorAll('[data-countdown]')) {
      const sec=Math.max(0,Math.ceil((Date.parse(badge.dataset.countdown)-now)/1000));
      badge.textContent=[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');
    }
  }
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button');if(!btn)return;
    if(btn.hasAttribute('data-retry')){refresh();return;}
    if(btn.dataset.sport)sport=btn.dataset.sport;else if(btn.dataset.day)day=Number(btn.dataset.day);else return;
    for(const b of btn.parentElement.children){b.setAttribute('aria-pressed',String(b===btn));b.classList.toggle('active',b===btn);}render();
  });
  async function refresh() {
    if(busy)return;busy=true;
    try {
      const res=await fetch(endpoint,{signal:AbortSignal.timeout(10000)});
      if(!res.ok)throw Error();const doc=new DOMParser().parseFromString(await res.text(),'text/html');
      const template=doc.querySelector('#manual-matches');
      if(!template)throw Error('Missing match list');
      rows=Array.from(template.content.querySelectorAll('article'),node=>{
        const m={...node.dataset};const end=Date.parse(m.end);
        return {...m,expires:end+20*60000};
      }).filter(m=>m.id && m.home && m.away && Number.isFinite(Date.parse(m.start)) && Number.isFinite(m.expires) && /^https:\/\//i.test(m.link));
      if(!root.querySelector('[data-retry]').hidden) signature=''; root.querySelector('[data-retry]').hidden=true;render();
    } catch {
      note.textContent=rows?'Updates paused. Showing the last schedule.':'Schedule temporarily unavailable.';
      root.querySelector('[data-retry]').hidden=false;
    } finally{busy=false;}
  }
  document.addEventListener('v-ready',render);
  refresh();setInterval(render,1000);setInterval(()=>{if(!document.hidden)refresh();},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){render();refresh();}});
})();

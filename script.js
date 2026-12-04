(function(){
  const C = window.VY_CONFIG, d = document, root = d.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // copy + footer
  d.getElementById('offer').textContent = C.offerLine;
  d.getElementById('yr').textContent = new Date().getFullYear();
  const mail = d.getElementById('mail');
  if (C.email){ mail.textContent = C.email; mail.href = 'mailto:' + C.email; } else mail.remove();
  const icons = {
    instagram:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r=".9" fill="currentColor" stroke="none"/></svg>',
    tiktok:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 3c.4 2.2 1.8 3.7 4 3.9v3.2c-1.5 0-2.8-.4-4-1.2v6.3c0 3.4-2.5 5.8-5.7 5.8S5.2 18.6 5.2 15.4s2.6-5.7 5.9-5.6v3.3c-1.4-.2-2.6.8-2.6 2.3 0 1.3 1 2.4 2.4 2.4 1.5 0 2.5-1 2.5-2.7V3h3.2z"/></svg>',
    pinterest:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 0-2.9l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.5 1.9-2.5.9 0 1.3.7 1.3 1.5 0 .9-.6 2.2-.9 3.5-.2 1 .6 1.9 1.6 1.9 1.9 0 3.4-2 3.4-5 0-2.6-1.9-4.4-4.5-4.4-3.1 0-4.9 2.3-4.9 4.7 0 .9.4 1.9.8 2.5.1.1.1.2.1.3l-.3 1.2c0 .2-.2.3-.4.2-1.4-.6-2.2-2.6-2.2-4.2 0-3.4 2.5-6.6 7.2-6.6 3.8 0 6.7 2.7 6.7 6.3 0 3.8-2.4 6.8-5.7 6.8-1.1 0-2.2-.6-2.5-1.3l-.7 2.6c-.2 1-.9 2.2-1.4 2.9A10 10 0 1 0 12 2z"/></svg>'
  };
  const soc = d.getElementById('social');
  for (const k of ['instagram','tiktok','pinterest']) if (C[k]) {
    const a = d.createElement('a'); a.href = C[k]; a.target = '_blank'; a.rel = 'noopener';
    a.setAttribute('aria-label', k); a.innerHTML = icons[k]; soc.appendChild(a);
  }

  // intro
  const go = () => requestAnimationFrame(() => root.classList.add('ready'));
  d.querySelectorAll('.wordmark span').forEach((s,i)=> s.style.transitionDelay = (1.15 + i*0.07)+'s');
  d.querySelectorAll('.reveal>span').forEach((s,i)=> s.style.transitionDelay = (1.6 + i*0.12)+'s');
  d.querySelector('.sub').style.transitionDelay = '2s';
  d.getElementById('signup').style.transitionDelay = '2.15s';
  if (reduced) root.classList.add('ready'); else setTimeout(go, 250);

  // countdown
  if (C.launchDate){
    const target = new Date(C.launchDate).getTime(), box = d.getElementById('count');
    if (!isNaN(target)){
      box.classList.add('on');
      const el = u => box.querySelector('[data-u="'+u+'"]'), p = n => String(n).padStart(2,'0');
      const tick = () => {
        let t = Math.max(0, target - Date.now())/1000;
        el('d').textContent = p(Math.floor(t/86400)); el('h').textContent = p(Math.floor(t%86400/3600));
        el('m').textContent = p(Math.floor(t%3600/60)); el('s').textContent = p(Math.floor(t%60));
      };
      tick(); setInterval(tick, 1000);
    }
  }

  // signup
  const form = d.getElementById('signup'), F = form.elements, msg = d.getElementById('msg');
  const submitBtn = form.querySelector('.btn');
  const fail = t => { msg.textContent = t; msg.classList.add('err'); };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    // step 1: the first click on "notify me" reveals the name + email fields
    if (!root.classList.contains('asking')){
      root.classList.add('asking'); submitBtn.setAttribute('aria-expanded', 'true');
      submitBtn.querySelector('span').textContent = 'join the list';
      F.name.focus({preventScroll:true});
      return;
    }
    // step 2: save to the database, then send the email notification + thank-you
    const name = F.name.value.trim(), email = F.email.value.trim();
    msg.className = 'msg'; msg.textContent = '';
    if (!name){ fail('please enter your name.'); F.name.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){ fail('please enter a valid email address.'); F.email.focus(); return; }
    const btn = submitBtn; btn.disabled = true;
    try{
      const r = await fetch(C.saveEndpoint || '/api/subscribe', {method:'POST',
        headers:{'Accept':'application/json','Content-Type':'application/json'},
        body: JSON.stringify({name, email, company: F.company.value})});
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { fail(j.error || 'something went wrong — please try again.'); return; }

      if (j.duplicate){
        root.classList.add('done'); msg.textContent = C.alreadyLine || "You're already on the list — we'll be in touch.";
        return;
      }
      // Saved. Email notification + thank-you are best-effort: the signup is already stored.
      if (C.formEndpoint){
        fetch(C.formEndpoint, {method:'POST', keepalive:true, headers:{'Accept':'application/json','Content-Type':'application/json'},
          body: JSON.stringify({name, email, source:'vayaosa-coming-soon',
            _subject: C.notifySubject || 'New signup', _template:'table', _captcha:'false',
            _autoresponse: C.autoReply || ''})}).catch(() => {});
      }
      root.classList.add('done'); msg.textContent = C.successLine;
      window.dispatchEvent(new Event('vy:joined'));
    }catch(err){
      fail('something went wrong — please try again.');
    }finally{ btn.disabled = false; }
  });

  // magnetic button + cursor (desktop)
  if (matchMedia('(hover:hover) and (pointer:fine)').matches && !reduced){
    [submitBtn].forEach(btn => {
      btn.addEventListener('pointermove', e => { const r = btn.getBoundingClientRect();
        btn.style.transform = `translate(${(e.clientX-r.left-r.width/2)*.18}px,${(e.clientY-r.top-r.height/2)*.3}px)`; });
      btn.addEventListener('pointerleave', () => btn.style.transform = '');
    });
    const cur = d.querySelector('.cursor'); let x=innerWidth/2,y=innerHeight/2,cx=x,cy=y;
    addEventListener('pointermove', e => { x=e.clientX; y=e.clientY; });
    (function loop(){ cx+=(x-cx)*.2; cy+=(y-cy)*.2; cur.style.transform=`translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); })();
    const st = d.getElementById('stage');
    st.addEventListener('pointerenter', () => { if(!root.classList.contains('no3d')) cur.classList.add('big'); });
    st.addEventListener('pointerleave', () => cur.classList.remove('big'));
  }

  // decide 3D vs flat
  const gl = (() => { try { const c = d.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch(e){ return false; } })();
  if (!gl || reduced) root.classList.add('no3d');
  window.__vy3d = gl && !reduced;
  // if three.js fails to load within 6s, show the flat mark
  setTimeout(() => { if (!window.__vyRendered) root.classList.add('no3d'); }, 6000);
})();

(() => {
  const data = window.SITE_DATA;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  let lang = localStorage.getItem('gharam-language') === 'en' ? 'en' : 'ar';
  let activeCategory = 'all';
  let activeTrack = 0;
  let player = null;
  let youtubePlayer = null;
  let youtubeApiPromise = null;
  let youtubeTimer = null;
  let youtubePlaybackRequested = false;
  let revealObserver = null;
  const revealObserved = new WeakSet();
  const t = key => data.translations[lang][key] ?? data.translations.ar[key] ?? key;
  const text = val => typeof val === 'string' ? val : val[lang];
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const categoryName = id => ({all:t('all'),market:t('catMarket'),warehouse:t('catWarehouse'),trace:t('catTrace'),business:t('catBusiness')}[id]);

  function applyLanguage() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    const heroPhoto = $('.hero-photo');
    heroPhoto.src = lang === 'ar' ? 'hero_bg_ar.jpg' : 'hero_bg_en.jpg';
    heroPhoto.alt = lang === 'ar' ? 'د. غرام منصور' : 'Dr. Gharam Mansour';
    $('.lang-toggle').textContent = lang === 'ar' ? 'EN' : 'AR';
    $('.nav-logo').alt = lang === 'ar' ? 'د. غرام منصور' : 'Dr. Gharam Mansour';
    $$('[data-i18n]').forEach(el => { const key = el.dataset.i18n; if (data.translations[lang][key]) el.textContent = data.translations[lang][key]; });
    $('[name="name"]').placeholder = lang === 'ar' ? 'الاسم الكامل' : 'Full name';
    $('[name="contact"]').placeholder = lang === 'ar' ? 'name@example.com' : 'name@example.com';
    $('[name="message"]').placeholder = lang === 'ar' ? 'اكتب رسالتك هنا' : 'Write your message here';
    $('.menu-toggle').setAttribute('aria-label', lang === 'ar' ? 'فتح القائمة' : 'Open menu');
    renderEntities(); renderProjects(); renderArticles(); renderPlaylist(); renderVideos(); renderTimeline();
    $('#trackTitle').textContent = text(data.audioTracks[activeTrack].title);
    if (player) { player.pause(); player = null; $('#playButton').textContent = '▶'; }
  }

  function renderEntities() {
    $('#entityGrid').innerHTML = data.entities.map(e => `<article class="entity-card glass reveal"><div class="entity-top"><span class="entity-logo-wrap ${e.logoSurface === 'dark' ? 'entity-logo-dark' : ''}"><img class="entity-logo" src="${esc(e.logo)}" alt="${esc(text(e.name))} logo"></span><span class="entity-latin">${esc(e.latin)}</span></div><h3>${esc(text(e.name))}</h3><span class="entity-tag">${esc(text(e.tag))}</span><p>${esc(text(e.copy))}</p><div class="entity-meta">${e.location ? `<span>⌖ ${esc(t('location'))}</span>` : ''}${e.hotline ? `<span>☎ ${esc(t('hotline'))}: ${esc(e.hotline)}</span>` : ''}</div><a class="entity-link" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(t('visit'))} ↗</a></article>`).join('');
    observeReveals();
  }
  function renderProjects() {
    $('#projectGrid').innerHTML = data.projects.map(p => `<article class="project-card glass reveal"><span class="project-icon">${esc(p.icon)}</span><h3>${esc(text(p.title))}</h3><p>${esc(text(p.text))}</p></article>`).join(''); observeReveals();
  }
  function renderArticles() {
    const filters = [['all','all'],['market','catMarket'],['warehouse','catWarehouse'],['trace','catTrace'],['business','catBusiness']];
    $('#articleFilters').innerHTML = filters.map(([id,key]) => `<button class="filter-pill" type="button" data-category="${id}" aria-pressed="${activeCategory === id}">${esc(t(key))}</button>`).join('');
    const list = activeCategory === 'all' ? data.articles : data.articles.filter(a => a.category === activeCategory);
    $('#articleGrid').innerHTML = list.map((a) => `<article class="article-card glass reveal"><span class="article-number">${String(data.articles.indexOf(a)+1).padStart(2,'0')} / INSIGHT</span><h3>${esc(text(a.title))}</h3><span class="article-meta">${esc(categoryName(a.category))} • ${a.minutes} ${esc(t('readTime'))}</span><button class="article-open" type="button" data-article="${data.articles.indexOf(a)}">${esc(t('readArticle'))} ↗</button></article>`).join('');
    observeReveals();
    $$('.filter-pill').forEach(button => button.addEventListener('click', () => { activeCategory = button.dataset.category; renderArticles(); }));
    $$('[data-article]').forEach(button => button.addEventListener('click', () => openArticle(Number(button.dataset.article))));
  }
  function renderPlaylist() {
    $('#playlist').innerHTML = data.audioTracks.map((a,i) => `<button class="track ${i === activeTrack ? 'active' : ''}" type="button" data-track="${i}"><span class="track-num">0${i+1}</span><span>${esc(text(a.title))}</span></button>`).join('');
    $$('[data-track]').forEach(button => button.addEventListener('click', () => selectTrack(Number(button.dataset.track))));
  }
  function renderVideos() {
    $('#videoGrid').innerHTML = data.videos.map((v,i) => `<button class="video-card glass reveal" type="button" data-video="${i}"><span class="video-thumb"><img class="video-image" src="${esc(v.thumbnail)}" data-fallback="${esc(v.fallbackThumbnail)}" alt="" loading="lazy"><span class="play-icon">▶</span></span><h3>${esc(text(v.title))}</h3><span class="video-category">${esc(text(v.category))}</span></button>`).join('');
    $$('.video-image').forEach(img => {
      const useFallback = () => { if (!img.dataset.fallbackUsed) { img.dataset.fallbackUsed='true'; img.src=img.dataset.fallback; } };
      img.addEventListener('error',useFallback);
      img.addEventListener('load',()=>{ if(img.naturalWidth<=120) useFallback(); });
    });
    observeReveals(); $$('[data-video]').forEach(button => button.addEventListener('click', () => openVideo(Number(button.dataset.video))));
  }
  function renderTimeline() {
    $('#timeline').innerHTML = data.mediaTimeline.map(item => `<article class="timeline-item reveal"><span class="timeline-date">${esc(text(item.date))}</span><h3>${esc(text(item.title))}</h3><p>${esc(text(item.text))}</p></article>`).join(''); observeReveals();
  }
  const modal = $('#contentModal');
  function openModal(kicker,title,content) { $('#modalKicker').textContent=kicker; $('#modalTitle').textContent=title; $('#modalContent').innerHTML=content; modal.classList.add('open'); modal.setAttribute('aria-hidden','false'); document.body.style.overflow='hidden'; $('[data-close]',modal).focus?.(); }
  function closeModal() { modal.classList.remove('open'); modal.setAttribute('aria-hidden','true'); $('#modalContent').innerHTML=''; document.body.style.overflow=''; }
  function openArticle(i) { const article=data.articles[i]; openModal(categoryName(article.category),text(article.title),`<p><span class="sample-label">${esc(t('sample'))}</span></p><p>${esc(lang==='ar'?'سيُضاف نص المقال المعتمد هنا عند توفره. هذا المحتوى التجريبي يوضح شكل صفحة القراءة فقط.':'The approved article text will appear here when available. This sample content only demonstrates the reader layout.')}</p>`); }
  function openVideo(i) { const video=data.videos[i]; const body=`<div class="modal-video"><iframe src="${esc(video.embed)}" title="${esc(text(video.title))}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="width:100%;height:100%;border:0;border-radius:12px"></iframe></div>`; openModal(text(video.category),text(video.title),body); }
  $$('[data-close]').forEach(el => el.addEventListener('click',closeModal));
  document.addEventListener('keydown',e => { if(e.key==='Escape') closeModal(); });

  function selectTrack(i) { if(player) { player.pause(); player=null; } if(youtubePlayer) youtubePlayer.pauseVideo(); clearInterval(youtubeTimer); youtubePlaybackRequested=false; activeTrack=i; $('#trackTitle').textContent=text(data.audioTracks[i].title); $('#audioProgress').value=0; $('#currentTime').textContent='00:00'; $('#totalTime').textContent='00:00'; $('#playButton').textContent='▶'; renderPlaylist(); const track=data.audioTracks[i]; if(track.src) playTrack(); else if(!track.youtubeId) showToast(t('demoAudio')); }
  function ensureYouTubeApi() {
    if(window.YT?.Player) return Promise.resolve();
    if(youtubeApiPromise) return youtubeApiPromise;
    youtubeApiPromise = new Promise((resolve,reject) => {
      const previousReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if(typeof previousReady === 'function') previousReady(); resolve(); };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api'; script.async = true;
      script.onerror = reject; document.head.appendChild(script);
    });
    return youtubeApiPromise;
  }
  function syncYouTubePlayer() {
    if(!youtubePlayer || !data.audioTracks[activeTrack].youtubeId) return;
    const duration=youtubePlayer.getDuration(), current=youtubePlayer.getCurrentTime();
    $('#currentTime').textContent=timeString(current); $('#totalTime').textContent=timeString(duration);
    $('#audioProgress').value=duration ? current/duration*100 : 0;
  }
  function handleYouTubeState(event) {
    if(!window.YT?.PlayerState) return;
    const state=event.data, playing=state===YT.PlayerState.PLAYING;
    $('#playButton').textContent=playing?'Ⅱ':'▶'; clearInterval(youtubeTimer);
    if(playing) youtubeTimer=setInterval(syncYouTubePlayer,500);
    if(state===YT.PlayerState.ENDED) { $('#audioProgress').value=0; $('#currentTime').textContent='00:00'; }
  }
  function initYouTubeAudio() {
    const track=data.audioTracks.find(item=>item.youtubeId); if(!track) return;
    if(location.protocol==='file:') return;
    ensureYouTubeApi().then(() => {
      if(youtubePlayer) return;
      const playerVars={autoplay:0,controls:0,playsinline:1,rel:0,modestbranding:1,disablekb:1};
      if(location.protocol==='http:' || location.protocol==='https:') playerVars.origin=location.origin;
      youtubePlayer = new YT.Player('youtubeAudioPlayer', {
        width:'200', height:'200', videoId:track.youtubeId,
        playerVars,
        events:{onReady:event=>{if(youtubePlaybackRequested && data.audioTracks[activeTrack].youtubeId) event.target.playVideo();},onStateChange:handleYouTubeState,onError:()=>{youtubePlaybackRequested=false;$('#playButton').textContent='▶';showToast(t('demoAudio'));}}
      });
    }).catch(()=>{ if(youtubePlaybackRequested){youtubePlaybackRequested=false;$('#playButton').textContent='▶';showToast(t('demoAudio'));} });
  }
  function toggleYouTubeAudio() {
    if(location.protocol==='file:'){showToast(lang==='ar'?'مشغل YouTube يحتاج فتح الموقع عبر عنوان HTTP أو HTTPS.':'YouTube playback needs the site to be opened over HTTP or HTTPS.');return;}
    youtubePlaybackRequested=true;
    if(!youtubePlayer) { initYouTubeAudio(); return; }
    if(youtubePlayer.getPlayerState()===YT.PlayerState.PLAYING) { youtubePlaybackRequested=false; youtubePlayer.pauseVideo(); }
    else youtubePlayer.playVideo();
  }
  function playTrack() { const track=data.audioTracks[activeTrack]; if(track.youtubeId) { toggleYouTubeAudio(); return; } if(!track.src) { showToast(t('demoAudio')); return; } if(!player) { player=new Audio(track.src); player.addEventListener('timeupdate',syncPlayer); player.addEventListener('loadedmetadata',syncPlayer); player.addEventListener('ended',()=>{$('#playButton').textContent='▶';}); } if(player.paused) { player.play().then(()=>$('#playButton').textContent='Ⅱ').catch(()=>showToast(t('demoAudio'))); } else { player.pause(); $('#playButton').textContent='▶'; } }
  function timeString(seconds) { if(!Number.isFinite(seconds)) return '00:00'; return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(Math.floor(seconds%60)).padStart(2,'0')}`; }
  function syncPlayer() { if(!player) return; $('#currentTime').textContent=timeString(player.currentTime); $('#totalTime').textContent=timeString(player.duration); $('#audioProgress').value=player.duration ? player.currentTime/player.duration*100 : 0; }
  $('#playButton').addEventListener('click',playTrack);
  $('#audioProgress').addEventListener('input',e => { if(player?.duration) player.currentTime=Number(e.target.value)/100*player.duration; else if(youtubePlayer && data.audioTracks[activeTrack].youtubeId && youtubePlayer.getDuration()) youtubePlayer.seekTo(Number(e.target.value)/100*youtubePlayer.getDuration(),true); });

  let toastTimeout; function showToast(message) { const toast=$('#toast'); toast.textContent=message; toast.classList.add('show'); clearTimeout(toastTimeout); toastTimeout=setTimeout(()=>toast.classList.remove('show'),3300); }
  $('#contactForm').addEventListener('submit',async e => { e.preventDefault(); if(!data.contactEndpoint) { showToast(t('sentDemo')); return; } const button=$('.form-submit'); button.disabled=true; try { const response=await fetch(data.contactEndpoint,{method:'POST',body:new FormData(e.currentTarget),headers:{Accept:'application/json'}}); if(!response.ok) throw new Error('Request failed'); e.currentTarget.reset(); showToast(t('sentOk')); } catch { showToast(t('sendError')); } finally { button.disabled=false; } });

  $('.lang-toggle').addEventListener('click',()=>{lang=lang==='ar'?'en':'ar';localStorage.setItem('gharam-language',lang);applyLanguage();});
  const menu=$('.menu-toggle'); menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));$('.nav-links').classList.toggle('open',open);});
  $$('.nav-links a').forEach(link=>link.addEventListener('click',()=>{$('.nav-links').classList.remove('open');menu.setAttribute('aria-expanded','false');}));
  function countUp(el) { const end=Number(el.dataset.count); const suffix=el.textContent.includes('B')?'B+':(el.textContent.trim().endsWith('+')?'+':''); if(matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=`${end}${suffix}`;return;} const start=performance.now(),duration=1100; const tick=now=>{const p=Math.min(1,(now-start)/duration);const value=Math.round(end*(1-Math.pow(1-p,3)));el.textContent=`${value}${suffix}`;if(p<1)requestAnimationFrame(tick);};requestAnimationFrame(tick); }
  function observeReveals() {
    if(!('IntersectionObserver' in window)){ $$('.reveal').forEach(el=>el.classList.add('visible')); return; }
    if(!revealObserver) revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
      const el=entry.target;
      if(entry.isIntersecting){
        el.classList.add('visible');
        if(el.classList.contains('glass')){el.classList.remove('swept');void el.offsetWidth;el.classList.add('swept');}
        const number=$('.stat-number[data-count]',el);if(number)countUp(number);
      } else el.classList.remove('visible','swept');
    }),{threshold:.12,rootMargin:'0px 0px -25px 0px'});
    $$('.reveal').forEach((el,i)=>{if(!revealObserved.has(el)){el.style.transitionDelay=`${Math.min(i%4,3)*75}ms`;revealObserved.add(el);revealObserver.observe(el);}});
  }
  const sectionLinks=$$('.nav-links a'); const sectionObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){sectionLinks.forEach(a=>a.classList.toggle('active',a.getAttribute('href')===`#${entry.target.id}`));}}),{rootMargin:'-30% 0px -60% 0px'}); $$('main section[id]').forEach(s=>sectionObserver.observe(s));
  window.addEventListener('scroll',()=>{const max=document.documentElement.scrollHeight-innerHeight;$('.progress').style.width=(max>0?scrollY/max*100:0)+'%';},{passive:true});
  initYouTubeAudio(); observeReveals(); applyLanguage();
})();

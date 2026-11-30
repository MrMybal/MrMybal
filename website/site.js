(() => {
  'use strict';
  const site=window.SITE;
  const url=new URL(location.href);
  let language=url.searchParams.get('lang')==='fr'?'fr':'en';
  let activeHero=site.heroProjects.find(p=>p.slug==='shaderixel');
  const nav=document.querySelector('.main-nav');
  const menu=document.querySelector('.menu-toggle');
  const cards=[...document.querySelectorAll('[data-project]')];
  const filters=[...document.querySelectorAll('[data-filter]')];
  const search=document.querySelector('#project-search');
  const allowedFilters=new Set(filters.map(button=>button.dataset.filter));
  let currentFilter=allowedFilters.has(url.searchParams.get('category'))?url.searchParams.get('category'):'all';
  if(search)search.value=url.searchParams.get('q')||'';
  const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const word=(en,fr)=>language==='fr'?fr:en;

  function localLinks(){
    document.querySelectorAll('a[data-local]').forEach(link=>{
      const target=new URL(link.getAttribute('href'),location.href);
      target.searchParams.set('lang',language);
      link.href=target.href;
    });
  }

  function renderHero(project,focus=false){
    const container=document.querySelector('#hero-preview');
    if(!container)return;
    activeHero=project;
    document.querySelectorAll('[data-hero-project]').forEach(button=>{
      const active=button.dataset.heroProject===project.slug;
      button.setAttribute('aria-selected',String(active));
      button.tabIndex=active?0:-1;
      if(active){container.setAttribute('aria-labelledby',button.id);if(focus)button.focus();}
    });
    const media=container.querySelector('[data-gallery]');
    media.dataset.gallery=project.slug;
    media.setAttribute('aria-label',word(`Enlarge ${project.name} image`,`Agrandir l’image de ${project.name}`));
    media.dataset.ariaEn=`Enlarge ${project.name} image`;
    media.dataset.ariaFr=`Agrandir l’image de ${project.name}`;
    const image=media.querySelector('img');
    image.src=project.image;
    image.dataset.altEn=`${project.name} workspace`;
    image.dataset.altFr=`Espace de travail ${project.name}`;
    image.alt=language==='fr'?image.dataset.altFr:image.dataset.altEn;
    container.querySelector('[data-hero-name]').textContent=project.name;
    const category=container.querySelector('[data-hero-category]');
    category.dataset.en=project.category.en;category.dataset.fr=project.category.fr;
    category.textContent=project.category[language];
    const link=container.querySelector('[data-hero-link]');
    const target=new URL(project.href,location.href);target.searchParams.set('lang',language);link.href=target.href;
  }

  function updateFilters(updateURL=false){
    if(!cards.length||!site.filter)return;
    const query=normalize(search?.value.trim()||'');
    let visible=0;
    cards.forEach(card=>{
      const show=(currentFilter==='all'||card.dataset.category===currentFilter)&&(!query||normalize(card.dataset.search).includes(query));
      card.hidden=!show;if(show)visible++;
    });
    filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filter===currentFilter)));
    document.querySelector('#result-count').textContent=word(`${visible} ${visible===1?'project':'projects'} of ${cards.length}`,`${visible} ${visible===1?'projet':'projets'} sur ${cards.length}`);
    document.querySelector('.empty-state').hidden=visible!==0;
    if(updateURL){
      const target=new URL(location.href);
      currentFilter==='all'?target.searchParams.delete('category'):target.searchParams.set('category',currentFilter);
      search?.value.trim()?target.searchParams.set('q',search.value.trim()):target.searchParams.delete('q');
      history.replaceState(null,'',target);
    }
  }

  function setLanguage(value,updateURL=false){
    language=value==='fr'?'fr':'en';
    document.documentElement.lang=language;
    document.title=`${site.title[language==='fr'?1:0]} · ${language==='fr'?'Dépôts de projets':'Project repositories'}`;
    document.querySelector('meta[name="description"]').content=site.description[language==='fr'?1:0];
    document.querySelectorAll('[data-en][data-fr]').forEach(element=>{element.textContent=element.dataset[language];});
    document.querySelectorAll('[data-alt-en]').forEach(element=>{element.alt=language==='fr'?element.dataset.altFr:element.dataset.altEn;});
    document.querySelectorAll('[data-aria-en]').forEach(element=>{element.setAttribute('aria-label',language==='fr'?element.dataset.ariaFr:element.dataset.ariaEn);});
    document.querySelectorAll('[data-placeholder-en]').forEach(element=>{element.placeholder=language==='fr'?element.dataset.placeholderFr:element.dataset.placeholderEn;});
    document.querySelectorAll('[data-locale-en]').forEach(element=>{element.href=language==='fr'?element.dataset.localeFr:element.dataset.localeEn;});
    document.querySelectorAll('[data-set-language]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.setLanguage===language)));
    if(updateURL){const target=new URL(location.href);target.searchParams.set('lang',language);history.replaceState(null,'',target);}
    localLinks();renderHero(activeHero);updateFilters();
    if(menu.getAttribute('aria-expanded')==='true')menu.setAttribute('aria-label',word('Close navigation','Fermer la navigation'));
  }

  document.querySelectorAll('[data-set-language]').forEach(button=>button.addEventListener('click',()=>setLanguage(button.dataset.setLanguage,true)));
  document.querySelectorAll('[data-hero-project]').forEach(button=>{
    button.addEventListener('click',()=>renderHero(site.heroProjects.find(p=>p.slug===button.dataset.heroProject)));
    button.addEventListener('keydown',event=>{
      const buttons=[...document.querySelectorAll('[data-hero-project]')];
      let next=buttons.indexOf(button);
      if(event.key==='ArrowRight')next=(next+1)%buttons.length;
      else if(event.key==='ArrowLeft')next=(next-1+buttons.length)%buttons.length;
      else if(event.key==='Home')next=0;
      else if(event.key==='End')next=buttons.length-1;
      else return;
      event.preventDefault();renderHero(site.heroProjects.find(p=>p.slug===buttons[next].dataset.heroProject),true);
    });
  });

  function closeMenu(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label',word('Open navigation','Ouvrir la navigation'));}
  menu.addEventListener('click',()=>{
    const open=!nav.classList.contains('open');nav.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',word(open?'Close navigation':'Open navigation',open?'Fermer la navigation':'Ouvrir la navigation'));
  });
  nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',closeMenu));
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&nav.classList.contains('open')){closeMenu();menu.focus();}});
  window.matchMedia('(min-width:1051px)').addEventListener('change',event=>{if(event.matches)closeMenu();});
  filters.forEach(button=>button.addEventListener('click',()=>{currentFilter=button.dataset.filter;updateFilters(true);}));
  search?.addEventListener('input',()=>updateFilters(true));
  document.querySelector('[data-clear-filters]')?.addEventListener('click',()=>{currentFilter='all';search.value='';updateFilters(true);search.focus();});

  const viewer=document.querySelector('#image-dialog');
  const viewerImage=document.querySelector('#dialog-image');
  let gallery=[],galleryIndex=0,origin=null,previousScroll=0;
  function displayImage(index){
    galleryIndex=(index+gallery.length)%gallery.length;
    const image=gallery[galleryIndex];viewerImage.src=image.src;viewerImage.alt=image.alt[language];
    document.querySelector('#dialog-title').textContent=image.name;
    document.querySelector('#dialog-caption').textContent=image.alt[language]+(gallery.length>1?` · ${galleryIndex+1} / ${gallery.length}`:'');
    document.querySelector('.dialog-navigation').hidden=gallery.length<2;
  }
  document.addEventListener('click',event=>{
    const opener=event.target.closest('[data-gallery]');if(!opener)return;
    gallery=site.galleries[opener.dataset.gallery]||[];if(!gallery.length)return;
    origin=opener;previousScroll=window.scrollY;displayImage(Number(opener.dataset.imageIndex)||0);
    viewer.showModal();document.body.classList.add('modal-open');document.querySelector('.dialog-close').focus();
  });
  function restorePage(){
    if(!document.body.classList.contains('modal-open'))return;
    document.body.classList.remove('modal-open');const previous=document.documentElement.style.scrollBehavior;document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,previousScroll);origin?.focus({preventScroll:true});document.documentElement.style.scrollBehavior=previous;
  }
  function closeViewer(){viewer.close();restorePage();}
  document.querySelector('.dialog-close').addEventListener('click',closeViewer);
  viewer.addEventListener('cancel',event=>{event.preventDefault();closeViewer();});
  viewer.addEventListener('close',restorePage);
  viewer.addEventListener('click',event=>{if(event.target===viewer){const rect=viewer.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeViewer();}});
  viewer.addEventListener('keydown',event=>{
    if(event.key==='Tab'){
      const controls=[...viewer.querySelectorAll('button:not([disabled]),a[href],input,select,textarea,[tabindex="0"]')].filter(element=>element.getClientRects().length);
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey&&(document.activeElement===first||!viewer.contains(document.activeElement))){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&(document.activeElement===last||!viewer.contains(document.activeElement))){event.preventDefault();first?.focus();}
      return;
    }
    if(gallery.length<2)return;
    if(event.key==='ArrowRight'){event.preventDefault();displayImage(galleryIndex+1);}
    if(event.key==='ArrowLeft'){event.preventDefault();displayImage(galleryIndex-1);}
  });
  document.querySelector('[data-previous-image]').addEventListener('click',()=>displayImage(galleryIndex-1));
  document.querySelector('[data-next-image]').addEventListener('click',()=>displayImage(galleryIndex+1));

  // Do not consult browser locale or persist a language that would override an explicit URL.
  setLanguage(language);
  if(url.searchParams.has('lang')&&!['en','fr'].includes(url.searchParams.get('lang'))){const target=new URL(location.href);target.searchParams.set('lang','en');history.replaceState(null,'',target);}
})();

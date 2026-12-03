/* 광고 랜딩 공통 트래킹 (local-business · shortform-marketing)
   1) 카카오톡·전화 클릭 → GA4 'contact_click' + 메타 'Contact' (폼 Lead와 별도 집계)
   2) 네이버 애널리틱스·Microsoft Clarity: 페이지의 window.MUYI_NAVER_WA / MUYI_CLARITY_ID가 있을 때만,
      첫 화면을 막지 않게 load 이후에 불러온다. 비어 있으면 아무것도 안 함. */
(function(){
  if(window.__muyiTrack)return; window.__muyiTrack=true;

  function kind(el){
    var t=el.getAttribute('data-track'); if(t)return t;
    var h=el.getAttribute('href')||'';
    if(h.indexOf('pf.kakao.com')>-1)return 'kakao';
    if(h.indexOf('tel:')===0)return 'phone';
    return null;
  }
  document.addEventListener('click',function(e){
    var el=e.target&&e.target.closest&&e.target.closest('a[href],[data-track]');
    if(!el)return;
    var k=kind(el); if(!k)return;
    var where=(el.closest('section[id],header,footer,nav')||{}).id||(el.closest('header')?'header':el.closest('footer')?'footer':'etc');
    try{ if(typeof gtag==='function')gtag('event','contact_click',{method:k,location:where,page:location.pathname}); }catch(_){}
    try{ if(typeof fbq==='function')fbq('track','Contact',{content_name:k,content_category:where}); }catch(_){}
    try{ if(typeof wcs!=='undefined'&&window.MUYI_NAVER_WA&&window.wcs_do){ /* 네이버 전환(기타) */
      window._nasa=window._nasa||{}; window._nasa['cnv']=wcs.cnv('5','1'); wcs_do(window._nasa); } }catch(_){}
  },true);

  function load(src,cb){var s=document.createElement('script');s.async=true;s.src=src;if(cb)s.onload=cb;document.head.appendChild(s);}
  function later(){
    var wa=window.MUYI_NAVER_WA;
    if(wa){
      load('https://wcs.pstatic.net/wcslog.js',function(){
        try{ if(!window.wcs_add)window.wcs_add={}; window.wcs_add['wa']=wa; window._nasa=window._nasa||{};
          if(window.wcs){ wcs.inflow('muyi.co.kr'); wcs_do(window._nasa); } }catch(_){}
      });
    }
    var cl=window.MUYI_CLARITY_ID;
    if(cl){
      (function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,'clarity','script',cl);
    }
  }
  if(document.readyState==='complete')setTimeout(later,0);
  else window.addEventListener('load',function(){setTimeout(later,0);});
})();

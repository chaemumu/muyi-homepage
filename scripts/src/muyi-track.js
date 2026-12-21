/* 광고 랜딩 공통 트래킹 (local-business · shortform-marketing)
   1) 카카오톡·전화 클릭 → GA4 'contact_click' + 메타 'Contact' + 구글 광고 전환(MUYI_GADS_CONTACT_LABEL 있을 때) (폼 Lead와 별도 집계)
   2) 네이버 광고 전환 추적(프리미엄 로그 분석 공통키, 모든 페이지) + 네이버 애널리틱스(페이지의 MUYI_NAVER_WA가 있을 때)
      + Microsoft Clarity(MUYI_CLARITY_ID) — 첫 화면을 막지 않게 load 이후에 불러온다.
   3) 네이버 전환: window.muyiNaverConv('lead') — 폼 전송 성공 콜백에서 호출(신 스크립트 wcs.trans).
      전화·카카오 클릭은 'custom001'. 스크립트가 아직 안 떴으면 줄 세웠다가 뜨면 보냄. */
(function(){
  if(window.__muyiTrack)return; window.__muyiTrack=true;

  var NAVER_AD='s_dcd9bb636ad', NAVER_DOMAIN='muyi.co.kr'; /* 네이버 검색광고 공통키(공개 값) · 1차 도메인 */
  var navReady=false, navQ=[];
  function navSend(type){
    try{ window.wcs_add=window.wcs_add||{}; window.wcs_add['wa']=NAVER_AD; window.wcs.trans({type:type}); }catch(_){}
  }
  window.muyiNaverConv=function(type){ if(navReady)navSend(type); else navQ.push(type); };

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
    try{ if(typeof gtag==='function'){
      gtag('event','contact_click',{method:k,location:where,page:location.pathname});
      if(window.MUYI_GADS_ID&&window.MUYI_GADS_CONTACT_LABEL)gtag('event','conversion',{send_to:window.MUYI_GADS_ID+'/'+window.MUYI_GADS_CONTACT_LABEL}); /* 구글 광고 전환: 전화·카톡 클릭 */
    } }catch(_){}
    try{ if(typeof fbq==='function')fbq('track','Contact',{content_name:k,content_category:where}); }catch(_){}
    window.muyiNaverConv('custom001'); /* 네이버 전환: 전화·카카오 문의 클릭 */
  },true);

  function load(src,cb){var s=document.createElement('script');s.async=true;s.src=src;if(cb)s.onload=cb;document.head.appendChild(s);}
  function later(){
    var wa=window.MUYI_NAVER_WA;
    load('https://wcs.naver.net/wcslog.js',function(){
      if(!window.wcs)return;
      window.wcs_add=window.wcs_add||{};
      try{ if(wa){ window.wcs_add['wa']=wa; window.wcs_do(); } }catch(_){}           /* 네이버 애널리틱스 */
      try{ window.wcs_add['wa']=NAVER_AD; window.wcs.inflow(NAVER_DOMAIN); window.wcs_do(); }catch(_){} /* 광고 전환 추적 PV(마지막에 — 전환은 이 키로) */
      navReady=true; while(navQ.length)navSend(navQ.shift());
    });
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

/* 유입 추적 — 문의 폼이 함께 보내는 값(window.muyiAttribution)을 만든다. 메인·로컬·스튜디오·공공·박람회 공용(2026-12-31~)
   utm_*·fbclid·gclid(기존) + 네이버 검색광고(n_media·n_query·n_keyword…) + 어디서 왔는지(referrer 주소·경로만, 검색어·쿼리 제외) + 처음 들어온 주소(landing).
   세션 첫 진입 값을 sessionStorage에 두고, 광고 값이 있는 주소로 다시 들어오면 그 값으로 바꾼다. 3D·폼 스크립트와 별개라 실패해도 문의 접수는 막히지 않는다. */
(function(){
  if(window.muyiAttribution)return;
  var UTM=['utm_source','utm_medium','utm_campaign','utm_content','utm_term'];
  var NAVER=['n_media','n_query','n_keyword','n_rank','n_ad','n_ad_group','n_campaign_type','NaPm'];
  var AD=UTM.concat(['fbclid','gclid'],NAVER);
  var q=new URLSearchParams(location.search),a={},hit=false;
  function get(k){try{return sessionStorage.getItem(k);}catch(e){return null;}}
  function set(k,v){try{sessionStorage.setItem(k,v);}catch(e){}}
  AD.forEach(function(k){var v=q.get(k);if(v){a[k]=v.slice(0,200);hit=true;}});
  if(hit){a.landed_at=Date.now();set('muyi_attr',JSON.stringify(a));}
  /* 처음 들어온 곳: 세션에 한 번만 기록(광고 값이 있는 진입이면 그 진입으로 덮어씀) */
  var trace=null;try{trace=JSON.parse(get('muyi_trace')||'null');}catch(e){}
  if(!trace||hit){
    var ref='';
    try{if(document.referrer){var u=new URL(document.referrer);if(u.hostname!==location.hostname)ref=(u.hostname+u.pathname).slice(0,300);}}catch(e){}
    if(!trace||ref||hit){
      var n={};NAVER.forEach(function(k){if(a[k])n[k]=a[k];});
      trace={ref:ref||(trace&&trace.ref)||'',landing:(location.pathname+(q.get('biz')?'?biz='+q.get('biz'):'')).slice(0,300),n:n};
      set('muyi_trace',JSON.stringify(trace));
    }
  }
  function ck(n){try{var m=document.cookie.match('(?:^|; )'+n+'=([^;]*)');return m?decodeURIComponent(m[1]):null;}catch(e){return null;}}
  window.muyiAttribution=function(){
    var s=a;
    if(!hit){try{s=JSON.parse(get('muyi_attr')||'{}');}catch(e){s={};}}
    var utm={};UTM.forEach(function(k){if(s[k])utm[k]=s[k];});
    var t={};try{t=JSON.parse(get('muyi_trace')||'{}')||{};}catch(e){}
    var out={utm:utm,click:{
      fbclid:s.fbclid||null,gclid:s.gclid||null,fbp:ck('_fbp'),
      /* 픽셀이 _fbc를 아직 못 만들었으면 메타 규격(fb.1.타임스탬프.fbclid)으로 직접 구성 */
      fbc:ck('_fbc')||(s.fbclid?'fb.1.'+s.landed_at+'.'+s.fbclid:null)
    },trace:{ref:t.ref||'',landing:t.landing||'',n:t.n||{}}};
    NAVER.forEach(function(k){if(s[k]&&!out.trace.n[k])out.trace.n[k]=s[k];});
    return out;
  };
})();

/* 업종별 랜딩(/local-business/*) · 칼럼(/insights) 공통 동작 — scripts/build-landings.js 가 만든 페이지에서 사용
   - 등장 모션 · 카운터 · 문제 줄 켜기 · 진행 흐름 선 · FAQ · 헤더/모바일 바 · 칼럼 읽기 진행률·목차
   - 진단 폼: /functions/v1/contact 로 fetch (muyi-monitor.js 장애 감시가 이 호출을 봄) → 성공 시 메타 Lead · GA4 generate_lead · 구글 광고 전환
   - 고치면 부르는 곳의 ?v= 를 올리고 node scripts/asset-versions.js --write */
(function(){
  if(window.__muyiLp)return; window.__muyiLp=true;
  var $=function(s,r){return (r||document).querySelector(s);};
  var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 등장 모션 + 카운터 */
  function count(el){
    var to=parseFloat(el.dataset.to),t0=null,dur=1400;
    if(reduce||!isFinite(to))return;
    (function tick(ts){if(!t0)t0=ts;var p=Math.min(1,(ts-t0)/dur),v=Math.round(to*(1-Math.pow(1-p,3)));
      el.textContent=v.toLocaleString('ko-KR');if(p<1)requestAnimationFrame(tick);})(performance.now());
  }
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;
      e.target.classList.add('in');if(e.target.classList.contains('cnt'))count(e.target);io.unobserve(e.target);});},{rootMargin:'0px 0px -8% 0px'});
    $$('.rv,.cnt').forEach(function(el){io.observe(el);});
  }else $$('.rv').forEach(function(el){el.classList.add('in');});

  /* 히어로 손님 여정: 단계가 순서대로 켜짐 (이탈 구간 강조) */
  var jr=$$('.jr-i');
  if(jr.length&&!reduce){var ji=0;setInterval(function(){jr.forEach(function(el,i){el.classList.toggle('on',i<=ji);});ji=(ji+1)%(jr.length+1);},1100);}
  else jr.forEach(function(el){el.classList.add('on');});

  /* 스크롤: 헤더 · 모바일 바 · 문제 줄 · 흐름 선 · 읽기 진행률 · 목차 */
  var hd=$('#hd'),mbar=$('#mbar'),hero=$('#hero')||$('.art-hero')||$('.ins-hero'),cta=$('#cta');
  var pn=$$('.pn-i'),flow=$('.flow'),bar=$('.flow-bar'),fi=$$('.flow-i'),prog=$('#prog'),art=$('.prose');
  var toc=$$('.toc a'),heads=toc.map(function(a){return document.getElementById(a.getAttribute('href').slice(1));});
  var ticking=false;
  function onScroll(){
    ticking=false;
    var y=window.scrollY,vh=window.innerHeight;
    if(hd)hd.classList.toggle('on',y>20);
    if(mbar){var past=hero?hero.getBoundingClientRect().bottom<0:y>400,atCta=cta?cta.getBoundingClientRect().top<vh*.8&&cta.getBoundingClientRect().bottom>0:false;mbar.classList.toggle('on',past&&!atCta);}
    pn.forEach(function(el){var r=el.getBoundingClientRect();el.classList.toggle('on',r.top<vh*.62);});
    if(flow){
      var r=flow.getBoundingClientRect(),mob=window.innerWidth<=860;
      var p=Math.max(0,Math.min(1,(vh*.7-r.top)/(r.height+vh*.2)));
      if(bar){if(mob)bar.style.height=(p*100)+'%';else bar.style.width=(p*100)+'%';}
      fi.forEach(function(el,i){el.classList.toggle('on',p>=i/fi.length);});
    }
    if(prog&&art){var a=art.getBoundingClientRect();prog.style.transform='scaleX('+Math.max(0,Math.min(1,(vh*.3-a.top)/a.height))+')';}
    if(toc.length){var cur=-1;heads.forEach(function(h,i){if(h&&h.getBoundingClientRect().top<140)cur=i;});toc.forEach(function(a,i){a.classList.toggle('on',i===cur);});}
  }
  window.addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(onScroll);}},{passive:true});
  window.addEventListener('resize',onScroll);onScroll();

  /* FAQ */
  $$('.faq-q').forEach(function(b){b.addEventListener('click',function(){b.setAttribute('aria-expanded',b.getAttribute('aria-expanded')==='true'?'false':'true');});});

  /* 약관 모달 */
  var LEGAL={
    privacy:'<h2>개인정보처리방침</h2><p>주식회사 무이코퍼레이션(이하 "회사")은 진단 문의 접수를 위해 아래와 같은 개인정보를 수집합니다.</p><h3>1. 수집 항목</h3><ul><li>필수: 상호명, 연락처, 업종, 문의 내용</li><li>자동 수집: 접속 IP, 브라우저 정보, 쿠키, 광고 유입 정보(UTM·광고 클릭 식별자)</li><li>AI 상담 통화 시: 통화 녹음, 통화 요약</li></ul><h3>2. 수집 및 이용 목적</h3><ul><li>진단 문의 응대 및 결과 자료 발송</li><li>AI 상담원을 통한 확인 전화 및 상담 내용 기록 (\'통화 없이 리포트만\'을 선택하면 전화하지 않습니다)</li><li>광고 성과 측정 및 광고 최적화</li></ul><h3>3. 보유 및 이용 기간</h3><ul><li>문의 접수일로부터 1년 보관 후 파기</li></ul><h3>4. 제3자 제공 및 국외 이전</h3><ul><li>제공받는 자: Meta Platforms, Inc. (미국)</li><li>제공 항목: 암호화(SHA-256)된 연락처, 접속 IP, 브라우저 정보, 광고 클릭 식별자</li><li>제공 목적: 광고 전환 측정 및 광고 최적화</li><li>제공 시점·방법: 문의 접수 시 네트워크를 통한 전송</li><li>보유 기간: Meta의 데이터 정책에 따름</li></ul><h3>5. 처리 위탁</h3><ul><li>Supabase, Inc.: 문의 데이터 저장</li><li>Resend, Inc.: 접수 알림 메일 발송</li><li>Retell AI, Inc. (미국, 국외 이전): AI 상담 전화 발신, 통화 녹음·요약 — 연락처와 통화 음성이 통화 시점에 네트워크로 전송됩니다</li></ul><h3>6. 동의 거부 권리</h3><ul><li>동의를 거부하실 수 있으며, 이 경우 진단 문의 접수가 제한됩니다.</li></ul><h3>7. 문의처</h3><ul><li>이메일: info@muyi.co.kr</li></ul>',
    terms:'<h2>이용약관</h2><p>본 웹사이트는 주식회사 무이코퍼레이션이 운영하며, 이용자는 아래의 조건에 동의한 것으로 간주됩니다.</p><h3>1. 서비스 목적</h3><p>본 사이트는 마케팅 진단 및 정보 제공을 목적으로 운영됩니다.</p><h3>2. 책임의 제한</h3><p>회사는 제공되는 정보 및 진단 결과에 대해 특정 성과를 보장하지 않습니다.</p><h3>3. 지적재산권</h3><p>본 사이트의 모든 콘텐츠는 회사에 귀속되며, 무단 복제 및 사용을 금지합니다.</p>'
  };
  var lm=$('#lm'),lastFocus=null;
  function closeLegal(){if(!lm)return;lm.classList.remove('on');document.body.style.overflow='';if(lastFocus)lastFocus.focus();}
  $$('[data-legal]').forEach(function(b){b.addEventListener('click',function(e){e.preventDefault();if(!lm)return;lastFocus=b;
    $('#lmBody').innerHTML=LEGAL[b.dataset.legal];lm.classList.add('on');document.body.style.overflow='hidden';$('.lm-x',lm).focus();});});
  if(lm){lm.addEventListener('click',function(e){if(e.target===lm||e.target.classList.contains('lm-x'))closeLegal();});
    document.addEventListener('keydown',function(e){if(e.key==='Escape')closeLegal();});}

  /* 진단 폼 */
  var form=$('#form');if(!form)return;
  var API='https://pacyhanuwuizcxwoggen.supabase.co/functions/v1/contact';
  var KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBhY3loYW51d3VpemN4d29nZ2VuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU3MTI2NDgsImV4cCI6MjA5MTI4ODY0OH0.oe39KUtwr-mZ4OsqWQT6Y3USpigQpD825IM14mIFEaY';
  var store=$('#f-store'),phone=$('#f-phone'),msg=$('#f-msg'),agree=$('#f-agree'),nocall=$('#f-nocall'),sbtn=$('#sbtn'),fst=$('#fst');
  var industry=form.dataset.industry,landing=form.dataset.landing,label=sbtn.textContent;
  phone.addEventListener('input',function(){var d=phone.value.replace(/\D/g,'').slice(0,11),o=d;
    if(d.indexOf('02')===0){o=d.length>9?d.replace(/(\d{2})(\d{4})(\d+)/,'$1-$2-$3'):d.length>5?d.replace(/(\d{2})(\d{3})(\d+)/,'$1-$2-$3'):d.length>2?d.replace(/(\d{2})(\d+)/,'$1-$2'):d;}
    else o=d.length>10?d.replace(/(\d{3})(\d{4})(\d+)/,'$1-$2-$3'):d.length>6?d.replace(/(\d{3})(\d{3})(\d+)/,'$1-$2-$3'):d.length>3?d.replace(/(\d{3})(\d+)/,'$1-$2'):d;
    phone.value=o;});
  $$('#ctGrid .chip').forEach(function(b){b.addEventListener('click',function(){var on=b.getAttribute('aria-pressed')==='true';
    $$('#ctGrid .chip').forEach(function(x){x.setAttribute('aria-pressed','false');});b.setAttribute('aria-pressed',on?'false':'true');});});
  function err(el,t){if(el){el.classList.add('bad');el.setAttribute('aria-invalid','true');el.focus();}fst.className='fst err';fst.textContent=t;}
  form.addEventListener('submit',function(e){
    e.preventDefault();
    [store,phone].forEach(function(el){el.classList.remove('bad');el.removeAttribute('aria-invalid');});agree.closest('.agree').classList.remove('bad');
    fst.className='fst';fst.textContent='';
    var s=store.value.trim(),digits=phone.value.replace(/\D/g,'');
    if(!s)return err(store,'상호명을 입력해주세요.');
    if(digits.length<9)return err(phone,'연락처를 정확히 입력해주세요.');
    if(!agree.checked){agree.closest('.agree').classList.add('bad');return err(agree,'개인정보 수집·이용 동의가 필요합니다.');}
    var m=msg.value.trim(),ct=$('#ctGrid .chip[aria-pressed=true]');
    if(nocall&&nocall.checked)m='[통화 없이 리포트만 요청]'+(m?' '+m:'');
    if(ct)m=(m?m+'\n':'')+'[통화 편한 시간] '+ct.dataset.ct;
    m='['+landing+' 페이지]'+(m?' '+m:'');
    var body={name:s,store:s,phone:phone.value.trim(),message:m,type:industry,industry:industry,source:'local-business-diagnosis',
      event_id:'lbi-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),page_url:location.href};
    if(window.muyiAttribution){var a=window.muyiAttribution();body.utm=a.utm;body.click=a.click;}
    sbtn.disabled=true;sbtn.textContent='전송 중...';
    fetch(API,{method:'POST',headers:{'Content-Type':'application/json','apikey':KEY},body:JSON.stringify(body)})
    .then(function(r){
      if(!r.ok)throw new Error('fail');
      try{if(window.muyiNaverConv)muyiNaverConv('lead');}catch(_){} /* 네이버 광고 전환: 신청 */
      try{if(typeof fbq==='function')fbq('track','Lead',{content_category:industry,content_name:'local-business-diagnosis'},{eventID:body.event_id});}catch(_){}
      try{if(typeof gtag==='function'){gtag('event','generate_lead',{event_category:'form',event_label:industry,method:'local-business-'+form.dataset.slug});
        if(window.MUYI_GADS_ID&&window.MUYI_GADS_LEAD_LABEL)gtag('event','conversion',{send_to:window.MUYI_GADS_ID+'/'+window.MUYI_GADS_LEAD_LABEL,transaction_id:body.event_id});}}catch(_){}
      var done=document.createElement('div');done.className='done';done.setAttribute('role','status');done.tabIndex=-1;
      done.innerHTML='<div class="done-ic"><svg viewBox="0 0 24 24" fill="none" stroke="#0A0A0B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></div>'+
        '<h3>접수됐습니다</h3><p></p><a class="btn btn-g" href="https://pf.kakao.com/_VbxkKG/chat" target="_blank" rel="noopener">카카오톡으로 먼저 물어보기</a>';
      done.querySelector('p').textContent=s+' 진단 요청을 받았습니다. 영업일 기준 24시간 안에 담당자가 연락드립니다.';
      form.replaceChildren(done);done.focus();
    })
    .catch(function(){fst.className='fst err';fst.textContent='전송에 실패했습니다. 버튼을 다시 눌러 주시고, 계속 안 되면 070-8833-8210 또는 카카오톡으로 연락 주세요.';})
    .finally(function(){if(sbtn.isConnected){sbtn.disabled=false;sbtn.textContent=label;}});
  });
})();

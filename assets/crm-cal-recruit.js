// ── 캘린더 체험단 탭 팝업: 모집 팝업(recruitPopup) · 재계약/홀딩 보드(holdBoard) — crm-calendar.js에서 분리 (2026-12-01, 동작 그대로) ──
// crm-calendar.js가 필요할 때 불러와 자기 헬퍼·상태(C)를 넘겨 실행함 — 전역 공유 아님(스크립트가 두 번 실려도 각자 짝이 맞게).
(window.CRM_CAL_MODS = window.CRM_CAL_MODS || {}).recruit = function (C) {
  const { S, addMemo, applyPreRenew, campLib, clearLater, draw, editDays, findCo, md, mdw, openDetail, popup, preQ, renewNear, saveDays, suggestList, toggle } = C;
  // 모집 삭제: 이번 회차만(camp_tasks 모집 skipped, 직접 추가한 회차는 행 삭제) 또는 매월 그 날짜 규칙까지
  async function delRecruit(e, P) {
    const day = +e.cycle.slice(8), dim = new Date(+e.cycle.slice(0, 4), +e.cycle.slice(5, 7), 0).getDate();
    const rds = e.co.recruit_days || [];
    const ruleDay = e.adhoc ? null : rds.find((x) => Math.min(Number(x) || 1, dim) === day);
    const { data: rd } = await sb.from('rounds').select('id').eq('company_id', e.co.id).eq('cycle_on', e.cycle).maybeSingle();
    const warn = rd ? '\n(저장된 명단은 지우지 않고 남겨둡니다)' : '';
    const once = async () => {
      if (!confirm(`${e.co.name} ${md(e.cycle)} 모집 회차를 삭제할까요?\n발표·마감 일정도 같이 사라집니다.${warn}`)) return;
      const { error } = e.adhoc
        ? await sb.from('camp_tasks').delete().eq('company_id', e.co.id).eq('cycle_on', e.cycle)
        : await sb.from('camp_tasks').upsert({ company_id: e.co.id, cycle_on: e.cycle, step: '모집', due_on: e.task?.due_on || e.cycle, skipped: true }, { onConflict: 'company_id,cycle_on,step' });
      if (error) { toast('삭제 실패: ' + error.message); return; }
      D.close(); P.close(); toast(`${e.co.name} ${md(e.cycle)} 모집 삭제`); draw();
    };
    const rule = async () => {
      if (!confirm(`${e.co.name} 매월 ${ruleDay}일 모집을 그만할까요?\n이번 회차부터 매월 ${ruleDay}일 일정이 더 이상 생기지 않습니다.${warn}`)) return;
      await sb.from('camp_tasks').upsert({ company_id: e.co.id, cycle_on: e.cycle, step: '모집', due_on: e.task?.due_on || e.cycle, skipped: true }, { onConflict: 'company_id,cycle_on,step' });
      if (await saveDays(e.co, rds.filter((x) => x !== ruleDay).map(Number))) { D.close(); P.close(); }
    };
    const D = popup(`${e.co.name} · ${mdw(e.due)} 모집 삭제`, [
      el('div', { className: 'hint', text: ruleDay ? `매월 ${rds.join(', ')}일 모집 업체입니다. 이번 회차만 지울지, 매월 ${ruleDay}일 모집 자체를 그만할지 고르세요.` : '직접 추가한 회차입니다.' }),
    ], [el('button', { className: 'btn ghost', type: 'button', text: '취소', onclick: () => D.close() }), el('span', { className: 'sp' }),
      ruleDay ? el('button', { className: 'btn', type: 'button', text: `매월 ${ruleDay}일 모집 그만하기`, onclick: rule }) : null,
      el('button', { className: 'btn primary', type: 'button', text: '이번 회차만 삭제', onclick: once })].filter(Boolean));
    D.layer.querySelector('.pm-f').classList.add('rc-f');
  }
  // 모집 팝업 (간결): [회차] / [계약 회차] [모|완] — 모두 바로 저장
  //  회차 = camp_tasks 모집 label (바꾸면 그 회차 rounds.round_no도) · 계약 회차 = companies.camp_round_total(업체 공통, 비우면 계약에서 자동) · 진행 = phase
  //  자동 값(기록으로 계산)은 옵션 글자 뒤 '·자동'. 발표일은 발표 달력에서
  function recruitPopup(e, cfg) {
    // 회차·모|완 = 업체의 지금 회차(e.cur, 모든 달 칩 공통)에 저장 · 모집 팀은 이 회차에 (2026-12-01)
    const save = async (patch, msg, own) => {
      const cy = own ? e.cycle : e.cur?.cycle_on || e.cycle, tk = cy === e.cycle ? e.task : e.cur;
      const { data, error } = await sb.from('camp_tasks').upsert({ company_id: e.co.id, cycle_on: cy, step: '모집', due_on: tk?.due_on || (cy === e.cycle ? e.due || e.cycle : cy), label: tk?.label ?? null, phase: tk?.phase ?? null, ...patch }, { onConflict: 'company_id,cycle_on,step' }).select().single(); // 모집 팀·모|완만 저장할 땐 자동 회차를 label로 굳히지 않음 (굳히면 앞 회차를 바꿔도 이 달은 옛 번호로 남음)
      if (error) { toast('저장 실패: ' + error.message); return false; }
      if (cy === e.cycle) e.task = data;
      if (!own || e.cur?.cycle_on === cy) e.cur = data;
      P.mark(); toast(`${e.co.name} ${md(cy)} → ${msg}`); return true;
    };
    const opts = (n, sel, auto, unit, none) => [el('option', { value: '', text: none }), ...Array.from({ length: n }, (_, i) => el('option', { value: String(i + 1), text: `${i + 1}${unit}${auto && sel === i + 1 ? ' ·자동' : ''}`, selected: sel === i + 1 }))];
    const rSel = el('select', { className: 'fi rc-sel', title: '이번 회차 (모든 달력·상세에 같은 번호)' }, opts(Math.max(20, e.rno || 0, e.total || 0), e.rno, e.rnoAuto, '회차', '회차 자동'));
    rSel.insertBefore(el('option', { value: '-', text: '회차 없음', selected: (e.cur || e.task)?.label === '-' }), rSel.options[1]);
    rSel.onchange = async () => {
      const v = rSel.value || null, n = /^\d+$/.test(v || '') ? +v : null; // '' = 자동 · '-' = 회차 없음
      if (!(await save({ label: v }, n ? n + '회차' : v === '-' ? '회차 없음' : '회차 자동'))) return;
      const cy = e.cur?.cycle_on || e.cycle;
      if (n) await sb.from('rounds').update({ round_no: n, round_label: v }).eq('company_id', e.co.id).eq('cycle_on', cy);
      await clearLater(e.co.id, cy);
      e.rno = n; e.rnoAuto = false; [...rSel.options].forEach((o) => { o.text = o.text.replace(' ·자동', ''); });
    };
    const tSel = el('select', { className: 'fi rc-sel', title: '계약 회차 (업체 공통 · 비우면 계약 기간으로 자동 · 영구 = 회차 계속, 재계약 임박 없음)' }, opts(Math.max(36, e.total || 0), e.total, e.totalAuto, '회 계약', '계약 —'));
    tSel.append(el('option', { value: '0', text: '영구 (회차 계속)', selected: e.co.camp_round_total === 0 }));
    tSel.onchange = async () => {
      const v = tSel.value ? +tSel.value : null;
      const { error } = await sb.from('companies').update({ camp_round_total: v }).eq('id', e.co.id);
      if (error) { toast('저장 실패: ' + error.message); return; }
      e.co.camp_round_total = v; e.total = v || null; e.perm = v === 0; e.totalAuto = false; [...tSel.options].forEach((o) => { o.text = o.text.replace(' ·자동', ''); }); P.mark(); toast(`${e.co.name} 계약 ${v === 0 ? '영구' : v ? v + '회차' : '자동'}`);
    };
    // 모집 팀 수: 고르면 이번 회차(camp_tasks 모집 target·rounds.teams) + 업체 기본(companies.camp_teams)에 같이 저장 → 다음 달에도 유지 (2026-12-16~)
    //  이번 회차에 따로 정한 값이 없으면 업체 기본 · 업체 기본도 없으면 예전 달에 고른 마지막 값을 기본으로 보여 줌
    const nT = e.task?.target ?? null;
    const dOpt = el('option', { value: '', text: e.co.camp_teams ? `${e.co.camp_teams}팀 모집 ·기본` : '모집 팀 —' });
    const mSel = el('select', { className: 'fi rc-sel rc-teams', title: '모집 팀 수 (고르면 다음 달에도 유지)' }, [dOpt, ...Array.from({ length: Math.max(30, nT || 0) }, (_, i) => el('option', { value: String(i + 1), text: `${i + 1}팀 모집`, selected: nT === i + 1 }))]);
    if (!nT && !e.co.camp_teams) sb.from('camp_tasks').select('target,cycle_on').eq('company_id', e.co.id).eq('step', '모집').not('target', 'is', null).order('cycle_on', { ascending: false }).limit(1).then(({ data }) => { const t = data?.[0]?.target; if (t && !e.co.camp_teams) dOpt.text = `${t}팀 모집 ·기본`; }).catch(() => {});
    mSel.onchange = async () => {
      const v = mSel.value ? +mSel.value : null;
      if (!(await save({ target: v }, v ? `${v}팀 모집` : '모집 팀 기본', true))) return;
      if (v) {
        await sb.from('rounds').update({ teams: v }).eq('company_id', e.co.id).eq('cycle_on', e.cycle);
        if (e.co.camp_teams !== v) {
          const { error } = await sb.from('companies').update({ camp_teams: v }).eq('id', e.co.id);
          if (!error) { [e.co, ...(S.coAll || []).filter((c) => c.id === e.co.id && c !== e.co)].forEach((c) => { c.camp_teams = v; }); dOpt.text = `${v}팀 모집 ·기본`; }
        }
      }
    };
    const ph = el('div', { className: 'rc-seg', role: 'group' });
    const paintPh = () => ph.replaceChildren(...[['모', '모집 중'], ['완', '모집 완료']].map(([k, t]) => el('button', { type: 'button', className: (k === '모' ? 'mo' : 'wan') + ((e.cur || e.task)?.phase === k ? ' on' : ''), title: t + ' · 다시 누르면 해제', onclick: async () => { const v = (e.cur || e.task)?.phase === k ? null : k; if (await save({ phase: v }, v ? t : '진행 해제')) { e.rnoAuto = false; [...rSel.options].forEach((o) => { o.text = o.text.replace(' ·자동', ''); }); paintPh(); } } }, [k, el('span', { text: t })])));
    paintPh();
    // 선재계약: 다음 계약 회차 + 계약일 → 지금 계약 회차를 다 쓰면 자동 갱신 (applyPreRenew)
    const pre = el('button', { className: 'btn sm rc-pre', type: 'button' });
    const paintPre = () => { const q = preQ(e.co); pre.classList.toggle('on', !!q); pre.textContent = q ? `선재계약 +${q}` : '선재계약'; pre.title = q ? `${e.co.camp_renew_next_on ? md(e.co.camp_renew_next_on) + ' 계약 · ' : ''}지금 계약 회차를 다 쓰면 ${q}회 계약 1회차로 자동 갱신 · 눌러서 수정·삭제` : '재계약 임박 전에 미리 재계약한 경우 — 다음 계약 회차 등록'; };
    paintPre();
    pre.onclick = () => {
      const q0 = preQ(e.co);
      const n = el('select', { className: 'fi rc-sel' }, Array.from({ length: 36 }, (_, i) => el('option', { value: String(i + 1), text: `${i + 1}회 계약`, selected: (q0 || (e.renewed ? 0 : e.total) || 10) === i + 1 })));
      const d = el('input', { className: 'fi', type: 'date', value: e.co.camp_renew_next_on || todayKst() });
      const put = async (q, on) => {
        const patch = { camp_renew_next: q, camp_renew_next_on: q ? on || todayKst() : null };
        const { error } = await sb.from('companies').update(patch).eq('id', e.co.id);
        if (error) { toast('저장 실패: ' + error.message); return; }
        [e.co, ...(S.coAll || []).filter((c) => c.id === e.co.id && c !== e.co)].forEach((c) => Object.assign(c, patch));
        await addMemo(e.co, q ? `${md(patch.camp_renew_next_on)} 선재계약 +${q}회` : `${md(todayKst())} 선재계약 취소`, P.layer.querySelector('.memo-ta'));
        if (q) P.layer.querySelector('.rc-ack')?.remove();
        if (q) { // 재계약 칸에서 바로 뺌 (2026-12-23~): 계약일을 칸에 넣은 날보다 앞으로 적거나, 회차를 다 써서 바로 갱신되면 자동 정리(renewedHolds)가 놓침
          const { data: hs } = await sb.from('camp_holds').select('id,name,company_id').eq('kind', 'renew');
          const ids = (hs || []).filter((x) => (x.company_id ? x.company_id === e.co.id : nmKey(x.name) === nmKey(e.co.name))).map((x) => x.id);
          if (ids.length) { const { error: er } = await sb.from('camp_holds').delete().in('id', ids); if (er) toast('재계약 칸에서 빼지 못했습니다: ' + er.message); }
        }
        paintPre(); P.mark(); D.close(); toast(`${e.co.name} ${q ? `선재계약 +${q}회차` : '선재계약 삭제'}`);
      };
      const D = popup(`${e.co.name} · 선재계약`, [
        el('div', { className: 'hint', text: `지금 계약 ${e.renewed ? '' : (e.total ? e.total + '회차 중 ' : '')}${e.rno ? e.rno + '회차' : ''} 진행 중. 다음 계약을 미리 등록하면 빨간 표시·재계약 임박에서 빠지고, 지금 계약 회차를 다 쓰면 다음 모집부터 1회차로 자동 갱신됩니다.` }),
        el('div', { className: 'rc-row' }, [n, d]),
      ], [el('button', { className: 'btn ghost', type: 'button', text: '취소', onclick: () => D.close() }),
        q0 ? el('button', { className: 'btn ghost rc-del', type: 'button', text: '선재계약 삭제', onclick: () => put(null) }) : null,
        el('span', { className: 'sp' }),
        el('button', { className: 'btn primary', type: 'button', text: '저장', onclick: () => put(+n.value, d.value) })].filter(Boolean));
    };
    const gBox = el('div', { className: 'rc-guide' });
    const P = popup(`${e.co.name} · ${mdw(e.due)} 모집`, [
      el('div', { className: 'rc-row' }, [rSel, el('span', { className: 'rc-slash', text: '/' }), tSel, mSel, ph]), gBox,
    ], [
      el('button', { className: 'btn sm ghost', type: 'button', text: '⚙ 매월 모집일', onclick: () => { P.close(); editDays(e.co); } }),
      el('button', { className: 'btn sm ghost rc-del', type: 'button', text: '삭제', onclick: () => delRecruit(e, P) }),
      el('span', { className: 'sp' }),
      e.ann ? el('button', { className: 'btn sm', type: 'button', text: '발표 상세', onclick: () => { P.close(); openDetail({ ...e, step: '발표', due: e.ann }, cfg); } }) : null,
    ].filter(Boolean));
    P.layer.querySelector('.pm').classList.add('rc-pm');
    P.layer.querySelector('.pm-f').classList.add('rc-f');
    // 블로거 가이드 보기(읽기 전용, 버전 선택) + 업체 메모
    // [확인 완료] 켜기/끄기 (2026-12-16~): 누르면 메모 확인 창 → [확인] = 빨간 표시·재계약 임박에서 빠지고 '재계약' 칸(camp_holds renew)에 메모와 같이 옮김
    //  다시 누르면 되살림(camp_renew_ack 비움 + 이 업체의 재계약 칸 항목 삭제)
    const ack = renewNear(e) ? el('button', { className: 'btn sm rc-ack', type: 'button' }) : null;
    const paintAck = () => { const on = e.co.camp_renew_ack === e.total; ack.classList.toggle('on', on); ack.textContent = on ? '✓ 확인 완료' : '확인 완료'; ack.title = on ? '재계약 확인함 · 다시 누르면 빨간 표시·재계약 임박으로 되돌림' : `계약 ${e.total}회차 중 ${e.rno}회차 — 확인하면 재계약 칸으로 옮김`; };
    const setAck = async (v) => {
      const { error } = await sb.from('companies').update({ camp_renew_ack: v }).eq('id', e.co.id);
      if (error) { toast('저장 실패: ' + error.message); return false; }
      [e.co, ...(S.coAll || []).filter((c) => c.id === e.co.id && c !== e.co)].forEach((c) => { c.camp_renew_ack = v; }); paintAck(); P.mark(); return true;
    };
    if (ack) {
      paintAck();
      ack.onclick = async () => {
        if (e.co.camp_renew_ack === e.total) { // 확인 취소 → 재계약 임박으로 되돌림
          if (!(await setAck(null))) return;
          await sb.from('camp_holds').delete().eq('kind', 'renew').eq('company_id', e.co.id);
          toast(`${e.co.name} 재계약 확인 취소 · 재계약 임박으로 되돌림`); return;
        }
        const memo = el('textarea', { className: 'fi rc-ack-memo', rows: 3, placeholder: '메모 (예: 12월 말 재계약 통화 예정 · 15회 계약 검토)', value: `${e.rno}/${e.total}회차 · ` });
        const ok = async () => {
          const { data: hs } = await sb.from('camp_holds').select('id,kind').eq('kind', 'renew');
          const { error: er } = await sb.from('camp_holds').insert({ kind: 'renew', name: e.co.name, company_id: e.co.id, note: memo.value.trim() || null, sort: (hs || []).length, created_by: me });
          if (er) { toast('재계약 칸 저장 실패: ' + er.message); return; }
          if (!(await setAck(e.total))) return;
          D.close(); toast(`${e.co.name} 재계약 확인 완료 → 재계약 칸으로 옮김`);
        };
        const D = popup(`${e.co.name} · 재계약 확인`, [
          el('div', { className: 'hint', text: `계약 ${e.total}회차 중 ${e.rno}회차. 확인하면 재계약 임박에서 빠지고 '재계약' 칸으로 메모와 같이 옮깁니다.` }),
          memo,
        ], [el('button', { className: 'btn ghost', type: 'button', text: '취소', onclick: () => D.close() }), el('span', { className: 'sp' }),
          el('button', { className: 'btn primary rc-ack-ok', type: 'button', text: '확인', onclick: ok })]);
        D.layer.querySelector('.pm-f').classList.add('rc-f');
        memo.focus(); memo.setSelectionRange(memo.value.length, memo.value.length);
      };
    }
    // 가이드 머리 오른쪽: [확인 완료] [선재계약] [가이드 복사]
    campLib().then(async () => { gBox.append(await window.CRM_CAMP.guideView(e.co, { before: el('span', { className: 'rc-acts' }, [ack, pre].filter(Boolean)) })); window.CRM_CAMP.memoSide(P.layer, e.co); }).catch(() => {});
  }

  // ── 모집 보류 지점: 재계약 · 홀딩 두 칸 (camp_holds, 팀 공유). 업체명 + 메모(예: 3완/3회차 · 10월에 재개) ──
  const HB = [['renew', '재계약', '#16A34A', '재계약 대기 · 회차 다 쓴 지점'], ['hold', '홀딩 · 모집 보류', '#D97706', '잠시 멈춘 지점 · 재개 시점 메모']];
  // 데이터를 먼저 받아 그린 뒤 돌려준다 (늦게 채워지며 달력이 아래로 밀리는 현상 방지)
  async function holdBoard(soon = [], cfg) {
    const wrap = el('div', { className: 'hb-wrap' });
    const load = async () => {
      let { data, error } = await sb.from('camp_holds').select('*').order('sort').order('created_at').limit(500);
      if (error) { wrap.replaceChildren(el('div', { className: 'hint', text: '모집 보류 지점을 불러오지 못했습니다: ' + error.message })); return; }
      const gone = await renewedHolds(data || []);
      if (gone.length && !(await sb.from('camp_holds').delete().in('id', gone.map((x) => x.id))).error) {
        data = data.filter((x) => !gone.includes(x)); toast(`재계약 등록 → 재계약 칸에서 뺌: ${gone.map((x) => x.name).join(', ')}`);
      }
      suggestList();
      const soonCard = el('div', { className: 'card hb hb-soon' }, [
        el('div', { className: 'hb-h' }, [el('i'), el('h3', { text: '재계약 임박' }), el('span', { className: 'n', text: soon.length })]),
        el('div', { className: 'hb-list' }, soon.length ? soon.map((e) => el('div', { className: 'hb-row', title: '눌러서 모집 팝업 — [확인 완료]로 빼기', onclick: () => openDetail(e, cfg) }, [
          el('b', { text: e.co.name }), el('span', { className: 'hb-rt', text: `${e.rno}/${e.total}` }),
          el('small', { text: `${md(e.cycle)} 모집 · 남은 ${Math.max(0, e.total - e.rno)}회차 · ${e.co.sales_owner_name || '미배정'}` })])) : [el('div', { className: 'hb-empty', text: '계약 회차가 1회 이하 남은 지점이 없습니다' })]),
        el('div', { className: 'hb-foot', text: '계약 회차 − 진행 회차 ≤ 1 · 모집 팝업 [확인 완료]로 빼기' }),
      ]);
      soonCard.style.setProperty('--c', '#DC2626');
      const cards = HB.map(([k, title, c, ph]) => {
        const list = (data || []).filter((x) => x.kind === k);
        const nm = el('input', { className: 'fi nm', placeholder: '업체명', autocomplete: 'off' }); nm.setAttribute('list', 'cal-sugg');
        const nt = el('input', { className: 'fi', placeholder: '메모 (예: 3완/3회차 · 10월에 재개)' });
        const add = async () => {
          const name = nm.value.trim(); if (!name) { nm.focus(); return; }
          const co = findCo(name, S.coAll || []);
          const { error: e } = await sb.from('camp_holds').insert({ kind: k, name: co?.name || name, company_id: co?.id || null, note: nt.value.trim() || null, sort: list.length, created_by: me });
          if (e) { toast('저장 실패: ' + e.message); return; } load();
        };
        [nm, nt].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) add(); }));
        const card = el('div', { className: 'card hb' }, [
          el('div', { className: 'hb-h' }, [el('i'), el('h3', { text: title }), el('span', { className: 'n', text: list.length })]),
          el('div', { className: 'hb-list' }, list.length ? list.map((x) => el('div', { className: 'hb-row', title: '눌러서 수정', onclick: () => editHold(x, load) }, [
            el('b', { text: x.name }), el('button', { className: 'x', type: 'button', text: '✕', title: '빼기', onclick: async (e) => { e.stopPropagation(); if (!confirm(`${x.name}을(를) ${title}에서 뺄까요?`)) return; const { error: er } = await sb.from('camp_holds').delete().eq('id', x.id); if (er) { toast('삭제 실패: ' + er.message); return; } load(); } }),
            x.note ? el('small', { text: x.note }) : null].filter(Boolean))) : [el('div', { className: 'hb-empty', text: ph })]),
          el('div', { className: 'hb-add' }, [nm, nt, el('button', { className: 'btn sm', type: 'button', text: '추가', onclick: add })]),
        ]);
        card.style.setProperty('--c', c);
        return card;
      });
      wrap.replaceChildren(cards[0], soonCard, cards[1]);
    };
    await load();
    return wrap;
  }
  // 재계약 칸 자동 정리 (2026-12-16~): 칸에 넣은 뒤 같은 업체(같은 이름 포함)에 계약이 새로 등록되거나 선재계약이 생기면 뺄 항목
  const nmKey = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();
  async function renewedHolds(holds) {
    const rs = holds.filter((x) => x.kind === 'renew'); if (!rs.length) return [];
    const cos = S.coAll || [];
    const idOf = (x) => x.company_id || cos.find((c) => nmKey(c.name) === nmKey(x.name))?.id || null;
    const ids = [...new Set(rs.map(idOf).filter(Boolean))]; if (!ids.length) return [];
    const { data: cts, error } = await sb.from('contracts').select('company_id,created_at,paid_at').in('company_id', ids);
    if (error) return [];
    return rs.filter((x) => {
      const id = idOf(x); if (!id) return false;
      const at = String(x.created_at || ''), day = at.slice(0, 10), co = cos.find((c) => c.id === id);
      if (co && preQ(co) && String(co.camp_renew_next_on || '') >= day) return true; // 선재계약 등록
      return (cts || []).some((c) => c.company_id === id && String(c.created_at || '') > at); // 칸에 넣은 뒤 계약(결제) 등록
    });
  }
  function editHold(x, done) {
    const nm = el('input', { className: 'fi', value: x.name }); nm.setAttribute('list', 'cal-sugg');
    const nt = el('textarea', { className: 'fi', value: x.note || '', rows: 3, placeholder: '예: 3완/3회차 · 10월에 재개' });
    const kd = el('select', { className: 'fi' }, HB.map(([k, t]) => el('option', { value: k, text: t, selected: k === x.kind })));
    const P = popup(`${x.name} · 모집 보류 지점`, [
      el('label', {}, [el('span', { className: 'lbl', text: '업체명' }), nm]),
      el('label', {}, [el('span', { className: 'lbl', text: '메모' }), nt]),
      el('label', {}, [el('span', { className: 'lbl', text: '칸' }), kd]),
    ], [
      x.company_id ? el('button', { className: 'btn ghost', type: 'button', text: '업체 상세', onclick: () => { P.close(); openCompanyPanel(x.company_id); } }) : null,
      el('span', { className: 'sp' }),
      el('button', { className: 'btn primary', type: 'button', text: '저장', onclick: async () => {
        const name = nm.value.trim(); if (!name) return;
        const f = findCo(name, S.coAll || []);
        const { error } = await sb.from('camp_holds').update({ name: f?.name || name, company_id: f?.id || (name === x.name ? x.company_id : null), note: nt.value.trim() || null, kind: kd.value, updated_at: new Date().toISOString() }).eq('id', x.id);
        if (error) { toast('저장 실패: ' + error.message); return; } P.close(); done();
      } }),
    ].filter(Boolean));
    P.layer.querySelector('.pm-f').classList.add('rc-f');
  }

  return { recruitPopup, holdBoard };
};

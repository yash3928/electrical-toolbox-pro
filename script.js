const $ = id => document.getElementById(id);
const qs = sel => document.querySelector(sel);
const qsa = sel => Array.from(document.querySelectorAll(sel));
const seasonsKo = {summer:'여름철(6월~8월)', springAutumn:'봄·가을철(3월~5월, 9월~10월)', springSummerAutumn:'봄·여름·가을철(3월~10월)', winter:'겨울철(11월~2월)'};
const seasonsShortKo = {summer:'여름철', springAutumn:'봄·가을철', springSummerAutumn:'봄·여름·가을철', winter:'겨울철'};
const loadKo = {light:'경부하', mid:'중간부하', peak:'최대부하'};
let equipmentItems = [];
const timeRanges = {};
const sameTimeSelections = {nonWinter:true, winter:true};
let appTariffVersion = (typeof TARIFF_VERSION !== 'undefined') ? TARIFF_VERSION : '요금표 기준 미지정';
let appTariffs = (typeof TARIFFS !== 'undefined') ? TARIFFS : [];
let tariffJsonStatus = '내장 요금표 사용';
let appTariffValidation = {ok:true, errors:[], warnings:[]};
let appTariffMeta = {};
let appTariffVerificationStatus = 'unknown';

function validateTariffData(data){
  const errors=[];
  const warnings=[];
  const contracts = Array.isArray(data?.contracts) ? data.contracts : [];
  const seasons=['summer','springAutumn','winter'];
  const loadKinds=['light','mid','peak'];
  if(!data || typeof data!=='object') errors.push('요금 데이터 형식이 올바르지 않습니다.');
  if(!contracts.length) errors.push('계약종별 데이터가 없습니다.');
  if(!data?.version && !data?.effectiveDate) warnings.push('요금표 기준일(version 또는 effectiveDate)이 없습니다.');
  const ids=new Set();
  contracts.forEach((t,idx)=>{
    const name=t?.label || t?.id || `계약종별 ${idx+1}`;
    if(!t?.id) errors.push(`${name}: id가 없습니다.`);
    if(t?.id){ if(ids.has(t.id)) errors.push(`${name}: id가 중복됩니다.`); ids.add(t.id); }
    if(!t?.label) errors.push(`${name}: label이 없습니다.`);
    if(!['tou','flat'].includes(t?.type)) errors.push(`${name}: type은 tou 또는 flat이어야 합니다.`);
    if(!Number.isFinite(Number(t?.basic)) || Number(t.basic)<=0) errors.push(`${name}: 기본요금이 숫자가 아닙니다.`);
    else if(Number(t.basic)>100000) warnings.push(`${name}: 기본요금이 비정상적으로 큽니다.`);
    if(t?.type==='tou'){
      seasons.forEach(season=>{
        if(!t.energy || !t.energy[season]) errors.push(`${name}: ${seasonsShortKo[season]||season} 요금이 없습니다.`);
        else loadKinds.forEach(k=>{
          const v=t.energy[season][k];
          if(!Number.isFinite(Number(v)) || Number(v)<=0) errors.push(`${name}: ${seasonsShortKo[season]||season} ${loadKo[k]||k} 단가가 숫자가 아닙니다.`);
          else if(Number(v)>1000) warnings.push(`${name}: ${seasonsShortKo[season]||season} ${loadKo[k]||k} 단가가 비정상적으로 큽니다.`);
        });
      });
    }else if(t?.type==='flat'){
      seasons.forEach(season=>{
        const v=t?.energy?.[season];
        if(!Number.isFinite(Number(v)) || Number(v)<=0) errors.push(`${name}: ${seasonsShortKo[season]||season} 단가가 숫자가 아닙니다.`);
        else if(Number(v)>1000) warnings.push(`${name}: ${seasonsShortKo[season]||season} 단가가 비정상적으로 큽니다.`);
      });
    }
  });
  if(typeof TARIFFS!=='undefined' && Array.isArray(TARIFFS) && TARIFFS.length && contracts.length !== TARIFFS.length){
    warnings.push(`계약종별 개수가 내장 기준(${TARIFFS.length}개)과 다릅니다. 현재 ${contracts.length}개입니다.`);
  }
  return {ok:errors.length===0, errors, warnings, contractCount:contracts.length};
}
function validationBadge(v){
  if(!v) return '';
  if(v.errors?.length) return `<span class="badge danger">데이터 형식 오류</span>`;
  if(appTariffVerificationStatus !== 'verified') return `<span class="badge warn">공식 원문 전수 대조 필요</span>`;
  return `<span class="badge ok">공식 원문 대조 완료</span>`;
}
function validationList(v){
  if(!v) return '';
  const rows=[];
  if(v.errors?.length){
    rows.push(`<tr><th>데이터 검증</th><td>검증 실패</td></tr>`);
    rows.push(`<tr><th>오류</th><td>${v.errors.map(esc).join('<br>')}</td></tr>`);
  }else{
    rows.push('<tr><th>데이터 검증</th><td>필수 항목과 단가 형식이 정상입니다.</td></tr>');
    if(v.contractCount) rows.push(`<tr><th>검증 계약종별</th><td>${v.contractCount}개</td></tr>`);
  }
  return `<div class="table-wrap"><table class="report-table"><tbody>${rows.join('')}</tbody></table></div>`;
}

function getTariffs(){ return appTariffs && appTariffs.length ? appTariffs : ((typeof TARIFFS !== 'undefined') ? TARIFFS : []); }

async function loadTariffJson(){
  try{
    const res = await fetch('tariff.json', {cache:'no-store'});
    if(!res.ok) throw new Error('tariff.json 없음');
    const data = await res.json();
    const validation = validateTariffData(data);
    appTariffMeta = data;
    appTariffVerificationStatus = data.verificationStatus || 'unknown';
    if(!validation.ok) throw new Error(validation.errors.join(' / '));
    const contracts = Array.isArray(data.contracts) ? data.contracts : [];
    appTariffValidation = validation;
    appTariffs = contracts;
    appTariffVersion = data.effectiveDate || data.version || appTariffVersion;
    tariffJsonStatus = `요금표 적용 (${appTariffVersion} 시행, ${contracts.length}개 계약종별)`;
  }catch(e){
    const builtInContracts = (typeof TARIFFS !== 'undefined' && Array.isArray(TARIFFS)) ? TARIFFS : [];
    appTariffValidation = {ok:true, errors:[], warnings:['tariff.json을 불러오지 못해 내장 데이터 사용'], contractCount:builtInContracts.length};
    tariffJsonStatus = `내장 검증 요금표 적용 (${appTariffVersion} 시행, ${builtInContracts.length}개 계약종별)`;
  }
}


// ===== Added calculators (v10.9.0) =====
function initCalculator(){
  if(!$('curPhase')) return;
  const calcList=$('calcPageList');
  const openCalcPage=(name)=>{
    const target=$('calc-'+name); if(!target) return;
    if(calcList) calcList.classList.add('hidden');
    qsa('.calc-panel').forEach(x=>x.classList.toggle('active',x===target));
  };
  $('calculator')?.addEventListener('click',e=>{const btn=e.target.closest('.calc-page-btn[data-calc]');if(!btn)return;e.preventDefault();openCalcPage(btn.dataset.calc);});
  qsa('.calc-close-btn').forEach(btn=>btn.addEventListener('click',()=>{
    qsa('.calc-panel').forEach(x=>x.classList.remove('active'));
    if(calcList) calcList.classList.remove('hidden');
    $('calculator').scrollIntoView({behavior:'smooth',block:'start'});
  }));
  $('curPhase').addEventListener('change',()=>{
    $('curVolt').value=$('curPhase').value==='three'?'380':'220';
  });
  $('curPowerType').addEventListener('change',()=>{
    $('curEff').disabled=$('curPowerType').value==='input';
    $('curEff').style.opacity=$('curPowerType').value==='input'?'.45':'1';
  });
  $('curCalcBtn').addEventListener('click',calcLoadCurrent);
  $('curResetBtn').addEventListener('click',()=>{
    ['curKw','curResult'].forEach(id=>{if($(id)) $(id).value='';});
    $('curVolt').value='380';$('curPhase').value='three';$('curPowerType').value='input';$('curPf').value='.90';$('curEff').value='.90';$('curEff').disabled=true;$('curResult').classList.add('hidden');
  });
  initVoltageDropCalculator();
  $('imbCalcBtn').addEventListener('click',calcImbalance);
  $('pfCalcBtn').addEventListener('click',calcPowerFactor);
  $('pfResetBtn').addEventListener('click',()=>{
    $('pfKw').value='';$('pfCurrent').value='.75';$('pfTarget').value='.95';$('pfResult').classList.add('hidden');
  });
  $('imbResetBtn').addEventListener('click',()=>{
    ['imbR','imbS','imbT'].forEach(id=>$(id).value='');$('imbResult').classList.add('hidden');
  });
  qsa('.energy-mode').forEach(btn=>btn.addEventListener('click',()=>{
    qsa('.energy-mode').forEach(x=>x.classList.toggle('active',x===btn));
    qsa('.energy-input-panel').forEach(x=>x.classList.toggle('active',x.id==='energy-'+btn.dataset.energyMode));
  }));
  $('energyPhase').addEventListener('change',()=>{$('energyVolt').value=$('energyPhase').value==='three'?'380':'220';});
  $('energyCalcBtn').addEventListener('click',calcEnergy);
  $('energyResetBtn').addEventListener('click',resetEnergy);
  $('curEff').disabled=true;
}


function initVoltageDropCalculator(){
  $('vdCableType').innerHTML=CABLE_TYPE_OPTIONS.map(x=>`<option value="${x.value}">${x.label}</option>`).join('');
  const fillSizes=()=>{
    const type=$('vdCableType').value, sizes=availableCableSizes(type);
    $('vdCableSq').innerHTML=sizes.map(sq=>`<option value="${sq}">${sq}SQ</option>`).join('');
  };
  fillSizes();
  $('vdCableType').addEventListener('change',fillSizes);
  $('vdPhase').addEventListener('change',()=>{$('vdVolt').value=$('vdPhase').value==='three'?'380':'220';});
  $('vdCalcBtn').addEventListener('click',calcVoltageDrop);
  $('vdResetBtn').addEventListener('click',()=>{
    $('vdPhase').value='three';$('vdVolt').value='380';$('vdLength').value='';$('vdCurrent').value='';
    $('vdPf').value='.90';$('vdCableType').value='CV';fillSizes();$('vdResult').classList.add('hidden');
  });
}
function calcVoltageDrop(){
  const phase=$('vdPhase').value, voltage=Number($('vdVolt').value), type=$('vdCableType').value;
  const sq=Number($('vdCableSq').value), length=Number($('vdLength').value), current=Number($('vdCurrent').value), pf=Number($('vdPf').value);
  if(!(voltage>0&&sq>0&&length>0&&current>0&&pf>0&&pf<=1)) return alert('전압, 케이블 굵기, 배선 길이, 부하전류, 역률을 올바르게 입력하세요.');
  const info=cableTypeInfo(type);
  // Approximate copper resistivity at the insulation's reference temperature.
  const rho=info.family==='PVC'?0.0206:0.0220; // ohm·mm²/m at approx. 70°C / 90°C
  const factor=phase==='three'?Math.sqrt(3):2;
  const drop=factor*length*current*rho/sq*pf;
  const percent=drop/voltage*100, endVoltage=voltage-drop;
  const phaseLabel=phase==='three'?'삼상':'단상';
  $('vdResult').innerHTML=`<div class="card" id="vdReport"><h4>전압강하 계산 결과</h4>
    <div class="metric-grid">
      <div class="metric"><span>전압강하</span><strong>${num(drop,2)} V</strong></div>
      <div class="metric"><span>전압강하율</span><strong>${num(percent,2)} %</strong></div>
      <div class="metric"><span>말단 예상전압</span><strong>${num(endVoltage,2)} V</strong></div>
    </div>
    <table class="report-table"><tbody>
      <tr><th>전원 / 기준전압</th><td>${phaseLabel} ${num(voltage,0)}V</td></tr>
      <tr><th>케이블</th><td>${esc(info.label)} · ${sq}SQ</td></tr>
      <tr><th>배선 길이</th><td>${num(length,1)}m (편도)</td></tr>
      <tr><th>부하전류 / 역률</th><td>${num(current,2)}A / ${num(pf,2)}</td></tr>
      <tr><th>계산 기준</th><td>구리도체 저항률 약 ${rho.toFixed(4)} Ω·mm²/m</td></tr>
    </tbody></table>
    <p class="basis">저항성분만 반영한 간편 추정값이며 케이블 리액턴스, 접속부 저항, 실제 도체온도 변화는 포함하지 않습니다. 장거리·대전류·모터 기동 회로는 제조사 R/X 데이터와 KEC 기준으로 재검토하세요. 허용 전압강하 판정은 설비 용도와 설계기준을 확인해야 합니다.</p>
    <div class="actions"><button class="secondary" type="button" onclick="copyElementText('vdReport')">결과 복사</button></div>
  </div>`;
  $('vdResult').classList.remove('hidden');
}
function resetEnergy(){
  ['energyKw','energyAmp','meterBefore','meterAfter'].forEach(id=>$(id).value='');
  $('energyLoad').value='100';$('energyHours').value='8';$('energyDays').value='30';$('energyQty').value='1';
  $('energyPhase').value='three';$('energyVolt').value='380';$('energyPf').value='.90';
  $('energyCurrentHours').value='8';$('energyCurrentDays').value='30';$('energyCurrentQty').value='1';
  $('meterRatio').value='1';$('meterPeriod').value='30';$('energyResult').classList.add('hidden');
}
function calcEnergy(){
  const mode=qsa('.energy-mode').find(x=>x.classList.contains('active'))?.dataset.energyMode||'kw';
  let kw=0, hours=0, days=0, qty=1, period=30, source='';
  if(mode==='kw'){
    kw=Number($('energyKw').value);
    const load=Number($('energyLoad').value), h=Number($('energyHours').value), d=Number($('energyDays').value);
    qty=Number($('energyQty').value); hours=h; days=d;
    if(!(kw>0&&load>=0&&load<=100&&h>=0&&h<=24&&d>=0&&d<=31&&qty>=1)) return alert('소비전력, 부하율, 운전시간, 운전일수 및 대수를 확인하세요.');
    kw=kw*load/100;
    source=`소비전력 ${num(kw,3)} kW(부하율 반영)`;
  }else if(mode==='current'){
    const v=Number($('energyVolt').value), a=Number($('energyAmp').value), pf=Number($('energyPf').value);
    const phase=$('energyPhase').value;
    hours=Number($('energyCurrentHours').value);days=Number($('energyCurrentDays').value);qty=Number($('energyCurrentQty').value);
    if(!(v>0&&a>0&&pf>0&&pf<=1&&hours>=0&&hours<=24&&days>=0&&days<=31&&qty>=1)) return alert('전압, 전류, 역률, 효율 및 운전조건을 확인하세요.');
    kw=(phase==='three'?Math.sqrt(3)*v*a: v*a)*pf/1000;
    source=`${phase==='three'?'삼상':'단상'} ${num(v,0)} V · ${num(a,2)} A · PF ${num(pf,2)}`;
  }else{
    const before=Number($('meterBefore').value), after=Number($('meterAfter').value), ratio=Number($('meterRatio').value);
    period=Number($('meterPeriod').value);
    if(!(before>=0&&after>=before&&ratio>0&&period>0)) return alert('전력량계 지침, 배율 및 검침기간을 확인하세요. 현재 지침은 이전 지침보다 작을 수 없습니다.');
    const total=(after-before)*ratio;
    const daily=total/period, monthly=daily*30, yearly=daily*365;
    $('energyResult').innerHTML=`<h4>전력량 계산 결과</h4><div class="metric-grid"><div class="metric"><span>검침기간 사용량</span><strong>${num(total,2)} kWh</strong></div><div class="metric"><span>일평균 사용량</span><strong>${num(daily,2)} kWh/day</strong></div><div class="metric"><span>30일 환산</span><strong>${num(monthly,2)} kWh</strong></div><div class="metric"><span>연간 환산</span><strong>${num(yearly,2)} kWh</strong></div></div><p class="basis">계산식: (현재 지침 − 이전 지침) × 계기 배율 = 검침기간 사용량. 월·연간 값은 검침기간의 일평균 사용량을 30일·365일로 환산한 추정치입니다.</p>`;
    $('energyResult').classList.remove('hidden');return;
  }
  const daily=kw*hours*qty, monthly=daily*days, yearly=monthly*12;
  $('energyResult').innerHTML=`<h4>전력량 계산 결과</h4><div class="metric-grid"><div class="metric"><span>계산 소비전력</span><strong>${num(kw,3)} kW</strong></div><div class="metric"><span>일간 전력량</span><strong>${num(daily,2)} kWh</strong></div><div class="metric"><span>월간 전력량</span><strong>${num(monthly,2)} kWh</strong></div><div class="metric"><span>연간 환산 전력량</span><strong>${num(yearly,2)} kWh</strong></div></div><p class="basis">${source} · 운전 ${num(hours,1)}시간/일 · ${num(days,0)}일/월 · ${num(qty,0)}대. 계산식: P(kW) × 운전시간(h) × 대수 = 전력량(kWh). 연간 환산은 입력한 월간 운전패턴이 12개월 동일하다고 가정한 값입니다.</p>`;
  $('energyResult').classList.remove('hidden');
}
function calcLoadCurrent(){
  const kw=Number($('curKw').value), v=Number($('curVolt').value), pf=Number($('curPf').value), eff=Number($('curEff').value);
  const phase=$('curPhase').value, output=$('curPowerType').value==='output';
  if(!(kw>0&&v>0&&pf>0&&pf<=1&&(!output||(eff>0&&eff<=1)))) return alert('용량, 전압, 역률 및 효율을 올바르게 입력하세요.');
  const p=kw*1000/(output?eff:1);
  const current=p/(phase==='three'?Math.sqrt(3)*v*pf:v*pf);
  const title=phase==='three'?'삼상':'단상';
  $('curResult').innerHTML=`<h4>계산 결과</h4><div class="metric-grid"><div class="metric"><span>계산 부하전류</span><strong>${num(current,2)} A</strong></div><div class="metric"><span>계산 조건</span><strong>${title} ${num(v,0)}V</strong></div></div><p class="basis">적용식: ${phase==='three'?'I = P ÷ (√3 × V × PF)':'I = P ÷ (V × PF)'}${output?' / 축출력 입력이므로 효율을 반영했습니다.':' / 입력전력이므로 효율은 반영하지 않았습니다.'} 실제 모터 전류는 명판전류 및 운전조건과 대조하세요.</p>`;
  $('curResult').classList.remove('hidden');
}
function calcAmpacity(){
  const sq=Number($('ampSq').value), base=Number($('ampBase').value), ib=Number($('ampIb').value), inn=Number($('ampIn').value);
  const factors=['ampTempFactor','ampGroupFactor','ampOtherFactor'].map(id=>Number($(id).value));
  if(!(base>0) || factors.some(x=>!(x>0&&x<=2))) return alert('기준 허용전류와 보정계수를 올바르게 입력하세요.');
  if(ib<0||inn<0) return alert('설계전류와 차단기 정격을 확인하세요.');
  const total=factors.reduce((a,b)=>a*b,1), iz=base*total;
  const checks=[];
  if(ib>0&&inn>0) checks.push({label:'Ib ≤ In',ok:ib<=inn,detail:`${num(ib,2)} A ≤ ${num(inn,1)} A`});
  if(inn>0) checks.push({label:'In ≤ Iz',ok:inn<=iz,detail:`${num(inn,1)} A ≤ ${num(iz,2)} A`});
  const ok=checks.length===2&&checks.every(x=>x.ok);
  const method=$('ampMethod').selectedOptions[0].textContent;
  $('ampResult').innerHTML=`<h4>보정 허용전류 결과</h4><div class="metric-grid"><div class="metric"><span>보정 허용전류 Iz</span><strong>${num(iz,2)} A</strong></div><div class="metric"><span>종합 보정계수</span><strong>${num(total,3)}</strong></div></div><div class="table-wrap"><table class="report-table"><tbody><tr><th>케이블</th><td>${esc($('ampCableType').selectedOptions[0].textContent)} · ${sq?sq+' SQ':'사용자 입력 기준값'}</td></tr><tr><th>공사방법</th><td>${esc(method)}</td></tr><tr><th>기준 Iz</th><td>${num(base,2)} A</td></tr><tr><th>온도 / 집합 / 기타</th><td>${factors.map(x=>num(x,2)).join(' × ')}</td></tr>${checks.map(x=>`<tr><th>${x.label}</th><td><span class="badge ${x.ok?'ok':'danger'}">${x.ok?'적합':'검토 필요'}</span> ${x.detail}</td></tr>`).join('')}</tbody></table></div><p class="basis">${checks.length===2?(ok?'입력한 값 기준으로 Ib ≤ In ≤ Iz 조건을 만족합니다.':'입력한 값 기준으로 보호협조 조건을 만족하지 않습니다.'):'설계전류와 차단기 정격을 모두 입력하면 Ib ≤ In ≤ Iz 조건을 확인할 수 있습니다.'} 공사방법별 기준 Iz 및 보정계수는 해당 KEC/KS 표와 케이블 제조사 자료로 확인한 값을 입력해야 합니다.</p>`;
  $('ampResult').classList.remove('hidden');
}
function calcPowerFactor(){
  const p=Number($('pfKw').value), current=Number($('pfCurrent').value), target=Number($('pfTarget').value);
  if(!(p>0&&current>0&&current<=1&&target>0&&target<=1)) return alert('유효전력과 역률을 올바르게 입력하세요. 역률은 0 초과 1 이하입니다.');
  if(target<=current) return alert('목표 역률은 현재 역률보다 크게 입력해야 합니다.');
  const kvar=p*(Math.tan(Math.acos(current))-Math.tan(Math.acos(target)));
  const before=p*Math.tan(Math.acos(current)), after=p*Math.tan(Math.acos(target));
  $('pfResult').innerHTML=`<h4>역률 개선 계산 결과</h4><div class="metric-grid"><div class="metric"><span>필요 콘덴서 용량</span><strong>${num(kvar,2)} kvar</strong></div><div class="metric"><span>보상 전 무효전력</span><strong>${num(before,2)} kvar</strong></div><div class="metric"><span>보상 후 잔여 무효전력</span><strong>${num(after,2)} kvar</strong></div><div class="metric"><span>목표 역률</span><strong>${num(target*100,1)} %</strong></div></div><p class="basis">이론상 필요 용량입니다. 실제 선정 시 표준 용량, 부하 변동, 고조파 및 직렬리액터 적용 여부, 전압·주파수 정격을 확인하세요.</p>`;
  $('pfResult').classList.remove('hidden');
}
function calcImbalance(){
  const a=[Number($('imbR').value),Number($('imbS').value),Number($('imbT').value)];
  if(a.some(x=>!Number.isFinite(x)||x<0)||a.every(x=>x===0)) return alert('R·S·T상 전류를 0 이상으로 입력하세요(세 상 모두 0은 불가).');
  const avg=a.reduce((x,y)=>x+y,0)/3, max=Math.max(...a), min=Math.min(...a);
  const deviations=a.map(x=>Math.abs(x-avg)), maxDev=Math.max(...deviations), rate=maxDev/avg*100;
  const rows=['R상','S상','T상'].map((name,i)=>`<tr><th>${name}</th><td>${num(a[i],2)} A</td><td>${num(deviations[i],2)} A</td></tr>`).join('');
  $('imbResult').innerHTML=`<h4>불평형률 계산 결과</h4><div class="metric-grid"><div class="metric"><span>평균전류</span><strong>${num(avg,2)} A</strong></div><div class="metric"><span>전류 불평형률</span><strong>${num(rate,2)} %</strong></div></div><div class="table-wrap"><table class="report-table"><thead><tr><th>상</th><th>측정전류</th><th>평균 대비 편차</th></tr></thead><tbody>${rows}</tbody></table></div><p class="basis">최대전류 ${num(max,2)} A / 최소전류 ${num(min,2)} A. 별지 제8호 판정: ${rate<=30?'적합 (30% 이하)':'요주의 (30% 초과)'}. 해당 서식의 전원품질 분석 기준이며 별도 설비 기준을 대체하지 않습니다.</p>`;
  $('imbResult').classList.remove('hidden');
}

// ===== Electrical material catalog v10.24.0 =====
const CATALOG_STORAGE_KEY='electricalToolboxMaterialCatalog_v1';
const CATALOG_SEEDED_KEY='electricalToolboxMaterialCatalog_seeded_v1026';
const CATALOG_SEED=[
  ["전선관·배관자재","CD 전선관","","콘크리트 매입 및 배선 보호용 CD관. 색상·호칭·길이별 규격 기입"],
  ["전선관·배관자재","PF 후렉시블 전선관","","가요 전선관. 내경·외경 및 사용 환경에 맞는 규격 기입"],
  ["전선관·배관자재","금속 전선관","","강제 전선관. 후강·박강 등 종류와 호칭 기입"],
  ["전선관·배관자재","금속 후렉시블 전선관","","기계·설비 연결부 배선 보호용 가요 금속관"],
  ["찬넬·지지자재","C 찬넬","","전선관·케이블 및 설비 지지용 C형 찬넬. 폭·높이·두께 기입"],
  ["찬넬·지지자재","찬넬 클램프","","찬넬에 전선관 및 부속을 고정하는 클램프"],
  ["찬넬·지지자재","찬넬 조인트·연결철물","","찬넬 길이 연장 및 직각 연결용 연결철물"],
  ["박스·함체자재","조인트박스","","전선관 접속·분기 및 배선 인출용 박스"],
  ["박스·함체자재","하이박스","","옥내·옥외 설비용 방수형 함체. 크기·재질·IP 등급 기입"],
  ["전선관 부속·커넥터","CD관 커넥터","","CD관과 박스 연결용 커넥터"],
  ["전선관 부속·커넥터","후렉시블 커넥터","","후렉시블 전선관과 박스·기기 연결용 커넥터"],
  ["전선관 부속·커넥터","금속관 커넥터·커플링","","금속 전선관 연결 및 박스 접속용 부속"],
  ["전선관 부속·커넥터","로크너트·부싱","","금속관 커넥터 체결 및 전선 피복 보호용 부속"],
  ["전선관 부속·커넥터","전선관 새들·클램프","","전선관 벽체·천장 고정용 새들 및 클램프"],
  ["수공구","롱노즈 플라이어","","협소한 공간의 전선 굽힘·파지 작업용"],
  ["수공구","니퍼","","전선 및 케이블 타이 절단용"],
  ["수공구","펜치","","전선 파지·절단 및 일반 전기공사 작업용"],
  ["수공구","전선 스트리퍼","","전선 피복 제거용. 적용 전선 굵기 기입"],
  ["수공구","절연 드라이버","","단자 및 전기기기 나사 체결용 절연 드라이버"],
  ["수공구","정밀 드라이버","","소형 단자 및 계장기기 나사 체결용"],
  ["수공구","케이블 커터","","전선·케이블 절단용"],
  ["수공구","수동 압착기","","압착단자 및 슬리브 압착용. 적용 단자 규격 기입"],
  ["수공구","몽키스패너","","전선관 부속 및 체결부 조임 작업용"],
  ["수공구","스패너·복스 세트","","볼트·너트 체결 및 해체용"],
];
let catalogItems=[]; let catalogEditId=null; let catalogPendingPhoto='';
const CATALOG_CATEGORY_STORAGE_KEY='electricalToolboxMaterialCatalog_categories_v1';
const CATALOG_DEFAULT_CATEGORIES=['전선관·배관자재','찬넬·지지자재','박스·함체자재','전선관 부속·커넥터','수공구','기타'];
let catalogCategories=[...CATALOG_DEFAULT_CATEGORIES];
let catalogOpenCategory='';
let catalogCloudReady=false, catalogCloudStarted=false, catalogCloudStartPromise=null, catalogUnsubscribe=null, catalogSaveQueue=Promise.resolve();
const firebaseConfig={apiKey:'AIzaSyC7VGzXjoM-q6Io7rykURc-HIa893PF5us',authDomain:'electrical-toolbox-pro.firebaseapp.com',projectId:'electrical-toolbox-pro',storageBucket:'electrical-toolbox-pro.firebasestorage.app',messagingSenderId:'361029261445',appId:'1:361029261445:web:bca32d7de625e7ffbe71ec',measurementId:'G-PVF8XET25L'};
let catalogDb=null;
function catalogStatus(message,isError=false){const el=$('catalogSyncStatus');if(el){el.textContent=message;el.style.color=isError?'#dc2626':'';}}
function initFirebaseCatalog(){
  try{
    if(!window.firebase){catalogStatus('Firebase SDK를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.',true);return false;}
    const app=window.firebase.apps.length?window.firebase.app():window.firebase.initializeApp(firebaseConfig);
    catalogDb=app.firestore();return true;
  }catch(e){console.error(e);catalogStatus('Firebase 초기화 실패: '+e.message,true);return false;}
}
function loadLocalCatalog(){
  try{const raw=localStorage.getItem(CATALOG_STORAGE_KEY);catalogItems=raw?JSON.parse(raw):[];if(!Array.isArray(catalogItems))catalogItems=[];
    if(!localStorage.getItem(CATALOG_SEEDED_KEY)){catalogItems=catalogItems.filter(v=>!/^base-\d+$/.test(String(v.id||'')));CATALOG_SEED.forEach((x,i)=>{const id='base-'+(i+1);if(!catalogItems.some(v=>v.id===id))catalogItems.push({id,category:x[0],name:x[1],photo:'',memo:x[3],spec:''});});localStorage.setItem(CATALOG_SEEDED_KEY,'1');}
    const legacy={'공구·측정기기':'측정·시험기기','동력·구동기기':'제어기기'};catalogItems.forEach(x=>{if(legacy[x.category])x.category=legacy[x.category];if(!CATALOG_CATEGORY_ORDER.includes(x.category))x.category='기타';if(!x.spec&&x.memo)x.spec=x.memo;delete x.memo;});
  }catch(e){catalogItems=[];}
  try{const saved=JSON.parse(localStorage.getItem(CATALOG_CATEGORY_STORAGE_KEY)||'null');catalogCategories=Array.isArray(saved)&&saved.length?[...new Set(saved.map(x=>String(x).trim()).filter(Boolean))]:[...CATALOG_DEFAULT_CATEGORIES];}catch(e){catalogCategories=[...CATALOG_DEFAULT_CATEGORIES];}
  catalogItems.forEach(x=>{if(x.category&&!catalogCategories.includes(x.category))catalogCategories.push(x.category);});
  saveCatalogData();saveCatalogCategories();
}
function saveCatalogData(){try{localStorage.setItem(CATALOG_STORAGE_KEY,JSON.stringify(catalogItems));return true;}catch(e){console.warn(e);return false;}}
function saveCatalogCategories(){try{localStorage.setItem(CATALOG_CATEGORY_STORAGE_KEY,JSON.stringify(catalogCategories));}catch(e){}}
function loadCatalogCategories(){catalogItems.forEach(x=>{if(x.category&&!catalogCategories.includes(x.category))catalogCategories.push(x.category);});saveCatalogCategories();}
function refreshCatalogCategoryControls(){
  const select=$('catalogCategory');
  if(select){const current=select.value;select.innerHTML=catalogCategories.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');select.value=catalogCategories.includes(current)?current:(catalogCategories[0]||'기타');}
}
function renderCatalog(){
  const grid=$('catalogGrid');if(!grid)return;
  const groups=catalogCategories.map(category=>({category,items:catalogItems.filter(x=>(x.category||'기타')===category)})).filter(g=>g.items.length);
  const card=x=>`<article class="catalog-card">${x.photo?`<img class="catalog-photo" src="${x.photo}" alt="${esc(x.name)}" loading="lazy">`:`<div class="catalog-photo-placeholder"><span>사진 미등록</span></div>`}<div class="catalog-card-body"><div class="catalog-name">${esc(x.name)}</div>${x.spec?`<div class="catalog-spec">${esc(x.spec)}</div>`:''}<div class="catalog-card-actions"><button type="button" data-catalog-edit="${x.id}">수정</button><button type="button" data-catalog-delete="${x.id}">삭제</button></div></div></article>`;
  grid.innerHTML=groups.map((g,i)=>`<section class="catalog-group ${catalogOpenCategory===g.category?'open':''}" data-catalog-group="${esc(g.category)}"><div class="catalog-group-header"><button type="button" class="catalog-group-toggle" data-catalog-category="${esc(g.category)}"><span class="catalog-group-number">${String(i+1).padStart(2,'0')}</span><span class="catalog-group-title">${esc(g.category)}</span><span class="catalog-group-chevron">⌄</span></button></div><div class="catalog-group-content"><div class="catalog-group-grid">${g.items.map(card).join('')}</div><div class="catalog-group-close-wrap"><button type="button" class="secondary catalog-group-close" data-catalog-close-category="${esc(g.category)}">닫기</button></div></div></section>`).join('');
  $('catalogEmpty').classList.toggle('hidden',catalogItems.length>0);
}
// 자재 사진은 Firestore 문서 크기 제한에 맞춰 JPEG로 압축해 저장합니다.
async function compressCatalogDataUrl(dataUrl){
  if(!dataUrl||!dataUrl.startsWith('data:image/'))return dataUrl||'';
  const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('사진 파일을 읽을 수 없습니다.'));image.src=dataUrl;});
  let max=640,quality=.68,result='';
  for(let pass=0;pass<8;pass++){
    const scale=Math.min(1,max/Math.max(img.width,img.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
    const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    result=canvas.toDataURL('image/jpeg',quality);
    if(result.length<=650000)return result;
    if(quality>.42)quality-=.08;else max=Math.max(240,Math.round(max*.82));
  }
  if(result.length>650000)throw new Error('사진 용량이 너무 큽니다. 더 작은 사진으로 다시 등록해 주세요.');
  return result;
}
async function compressCatalogFile(file){
  const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('사진 파일을 읽지 못했습니다.'));reader.readAsDataURL(file);});
  return compressCatalogDataUrl(dataUrl);
}
async function persistCatalogItem(item){
  if(!catalogDb||!catalogCloudReady)throw new Error('클라우드 연결이 아직 준비되지 않았습니다.');
  const clean={...item};
  if(clean.photo&&clean.photo.startsWith('data:image/'))clean.photo=await compressCatalogDataUrl(clean.photo);
  await catalogDb.collection('catalogItems').doc(String(clean.id)).set(clean);return clean;
}
async function persistCatalogCategories(){if(!catalogDb||!catalogCloudReady)return;await catalogDb.collection('catalogSettings').doc('main').set({categories:catalogCategories,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});}
async function startCatalogCloud(){
  if(catalogCloudReady) return true;
  if(catalogCloudStartPromise) return catalogCloudStartPromise;
  if(catalogCloudStarted) return false;
  catalogCloudStarted=true;
  catalogCloudStartPromise=(async()=>{
  if(!initFirebaseCatalog())return false;
  catalogStatus('클라우드 자료 확인 중...');
  try{
    const itemsRef=catalogDb.collection('catalogItems');const existing=await itemsRef.limit(1).get();
    const migrationRef=catalogDb.collection('catalogSettings').doc('migration');const migration=await migrationRef.get();
    if(!migration.exists){
      if(existing.empty){const batch=catalogDb.batch();for(const item of catalogItems){let photo=item.photo||'';if(photo.startsWith('data:image/'))photo=await compressCatalogDataUrl(photo);batch.set(itemsRef.doc(String(item.id)),{...item,photo});}batch.set(migrationRef,{completed:true,completedAt:firebase.firestore.FieldValue.serverTimestamp(),source:'localStorage',photoStorage:'firestore-compressed'});await batch.commit();}
      else await migrationRef.set({completed:true,skipped:true,completedAt:firebase.firestore.FieldValue.serverTimestamp()});
    }
    // 로컬에 남아 있는 사진을 클라우드 사진이 비어 있을 때만 복구합니다. 다른 자재 정보는 덮어쓰지 않습니다.
    for(const localItem of catalogItems){
      if(localItem.photo&&localItem.photo.startsWith('data:image/')){
        const docRef=itemsRef.doc(String(localItem.id));const remote=await docRef.get();
        const remotePhoto=remote.exists?(remote.data().photo||''):'';
        if(!remotePhoto||!remotePhoto.startsWith('data:image/')){
          const photo=await compressCatalogDataUrl(localItem.photo);
          await docRef.set({photo},{merge:true});
        }
      }
    }
    const settings=await catalogDb.collection('catalogSettings').doc('main').get();
    if(!settings.exists){await catalogDb.collection('catalogSettings').doc('main').set({categories:catalogCategories});}
    catalogCloudReady=true;
    catalogUnsubscribe=itemsRef.onSnapshot(snapshot=>{catalogItems=snapshot.docs.map(d=>({id:d.id,...d.data()}));saveCatalogData();renderCatalog();catalogStatus('클라우드 동기화 연결됨 · 다른 기기와 실시간 공유 중');},err=>{console.error(err);catalogStatus('자료 동기화 오류: '+err.message,true);});
    catalogDb.collection('catalogSettings').doc('main').onSnapshot(doc=>{const cats=doc.exists?doc.data().categories:null;if(Array.isArray(cats)&&cats.length){catalogCategories=[...new Set(cats.map(String))];saveCatalogCategories();refreshCatalogCategoryControls();renderCatalog();}},err=>console.error(err));
  }catch(e){console.error(e);catalogStatus('클라우드 연결 실패: '+e.message+' (Firestore 규칙을 확인해 주세요.)',true);return false;}
  return catalogCloudReady;
  })();
  try{return await catalogCloudStartPromise;}finally{catalogCloudStartPromise=null;if(!catalogCloudReady)catalogCloudStarted=false;}
}
function resetCatalogForm(){catalogEditId=null;catalogPendingPhoto='';$('catalogFormTitle').textContent='새 자재 등록';$('catalogName').value='';$('catalogCategory').value=catalogCategories[0]||'기타';$('catalogSpec').value='';$('catalogPhoto').value='';$('catalogForm').classList.add('hidden');$('catalogAddToggle').textContent='+ 자재 등록';}
function initCatalog(){if(!$('catalogGrid'))return;loadLocalCatalog();loadCatalogCategories();refreshCatalogCategoryControls();renderCatalog();
  // Defer Firestore work until the user actually opens the catalog. Local data is shown immediately.
  qsa('[data-tab=\"materialCatalog\"]').forEach(tab=>tab.addEventListener('click',()=>{if(!catalogCloudStarted&&!catalogCloudReady)startCatalogCloud();}));
  $('catalogAddToggle').addEventListener('click',()=>{const open=$('catalogForm').classList.contains('hidden');if(open){resetCatalogForm();$('catalogForm').classList.remove('hidden');$('catalogAddToggle').textContent='등록창 닫기';}else resetCatalogForm();});$('catalogCancel').addEventListener('click',resetCatalogForm);
  $('catalogPhoto').addEventListener('change',async()=>{const f=$('catalogPhoto').files?.[0];if(!f)return;if(!f.type.startsWith('image/')){alert('이미지 파일을 선택해 주세요.');return;}try{catalogPendingPhoto=await compressCatalogFile(f);catalogStatus('사진 압축 완료 · 클라우드에 저장할 준비가 되었습니다.');}catch(err){catalogPendingPhoto='';alert('사진 처리 실패: '+err.message);}});
  $('catalogSave').addEventListener('click',async()=>{const name=$('catalogName').value.trim();if(!name){alert('자재명을 입력해 주세요.');$('catalogName').focus();return;}if(!catalogCloudReady){alert('클라우드 연결이 완료될 때까지 잠시 기다려 주세요.');return;}const old=catalogItems.find(x=>x.id===catalogEditId);const item={id:catalogEditId||String(Date.now()),name,category:$('catalogCategory').value,spec:$('catalogSpec').value.trim(),photo:catalogPendingPhoto||old?.photo||''};const btn=$('catalogSave');btn.disabled=true;btn.textContent='저장 중...';try{const saved=await persistCatalogItem(item);const idx=catalogItems.findIndex(x=>x.id===saved.id);if(idx>=0)catalogItems[idx]=saved;else catalogItems.unshift(saved);saveCatalogData();await persistCatalogCategories();resetCatalogForm();renderCatalog();}catch(e){console.error(e);alert('클라우드 저장에 실패했습니다: '+e.message+'\nFirestore 연결 및 권한을 확인해 주세요.');}finally{btn.disabled=false;btn.textContent='저장';}});
  $('catalogGrid').addEventListener('click',async e=>{const closeCategory=e.target.closest('[data-catalog-close-category]');if(closeCategory){catalogOpenCategory='';renderCatalog();return;}const catBtn=e.target.closest('[data-catalog-category]');if(catBtn){const name=catBtn.dataset.catalogCategory;catalogOpenCategory=catalogOpenCategory===name?'':name;renderCatalog();return;}const edit=e.target.closest('[data-catalog-edit]'),del=e.target.closest('[data-catalog-delete]');if(edit){const x=catalogItems.find(v=>v.id===edit.dataset.catalogEdit);if(!x)return;catalogEditId=x.id;catalogPendingPhoto='';$('catalogFormTitle').textContent='자재 정보 수정';$('catalogName').value=x.name;$('catalogCategory').value=x.category;$('catalogSpec').value=x.spec||'';$('catalogPhoto').value='';$('catalogForm').classList.remove('hidden');$('catalogAddToggle').textContent='등록창 닫기';$('catalogForm').scrollIntoView({behavior:'smooth',block:'start'});}if(del){const x=catalogItems.find(v=>v.id===del.dataset.catalogDelete);if(x&&confirm(`'${x.name}' 자재를 삭제할까요?`)){try{await catalogDb.collection('catalogItems').doc(String(x.id)).delete();}catch(err){alert('삭제 실패: '+err.message);}}}});


}

function init(){
  // Navigation is initialized first so a failure in an optional feature cannot
  // disable the main menu on mobile or desktop.
  try { initTabs(); } catch(e) { console.error('Navigation initialization failed:', e); }
  const initializers = [
    ['equipment guide', initEquipmentGuide], ['catalog', initCatalog], ['converter', initConverter],
    ['materials', initMaterial], ['individual materials', initIndividualMaterial], ['conduit', initConduit],
    ['cable', initCable], ['terminal blocks', initTerminalBlock], ['calculator', initCalculator],
    ['saving', initSaving], ['tariff admin', initTariffAdmin]
  ];
  initializers.forEach(([name, fn]) => { try { fn(); } catch(e) { console.error(name + ' initialization failed:', e); } });
}
document.addEventListener('DOMContentLoaded', async()=>{
  // Do not hold up touch navigation while the optional tariff file is loading.
  init();
  try { await loadTariffJson(); } catch(e) { console.warn('Tariff data fallback:', e); }
});


function initEquipmentGuide(){
  const guideRoot=qs('#equipmentGuide');
  const closeGuideAccordions=()=>{
    if(guideRoot) guideRoot.querySelectorAll('details[open]').forEach(item=>item.removeAttribute('open'));
  };
  // Re-entering the guide always starts with every section collapsed.
  const guideTab=qsa('[data-tab="equipmentGuide"]');
  guideTab.forEach(tab=>tab.addEventListener('click',closeGuideAccordions));
  closeGuideAccordions();

  // Keep the guide compact: only one section may be open in the current model.
  // Each section also receives an explicit close control at its bottom.
  if(guideRoot){
    guideRoot.querySelectorAll('.guide-detail details, [data-guide-panel="eocr"] .guide-detail details, [data-guide-panel="eocr"] details').forEach(detail=>{
      if(!detail.querySelector(':scope > .guide-close-btn')){
        const closeButton=document.createElement('button');
        closeButton.type='button';
        closeButton.className='guide-close-btn';
        closeButton.textContent='닫기';
        closeButton.setAttribute('aria-label','이 기능 닫기');
        closeButton.addEventListener('click',()=>{detail.open=false;});
        detail.appendChild(closeButton);
      }
      detail.addEventListener('toggle',()=>{
        if(detail.open){
          const model=detail.closest('.guide-detail') || detail.closest('[data-guide-panel]') || guideRoot;
          model.querySelectorAll('details[open]').forEach(other=>{if(other!==detail) other.open=false;});
          if(detail.closest('.guide-detail')){
            guideRoot.classList.add('guide-function-focus');
            guideRoot.querySelectorAll('.guide-detail').forEach(card=>{
              card.classList.toggle('guide-focus-selected',card===detail.closest('.guide-detail'));
            });
            guideRoot.querySelectorAll('.guide-detail details').forEach(item=>{
              item.classList.toggle('guide-focus-open',item===detail);
            });
          }
        }else if(!guideRoot.querySelector('.guide-detail details[open]')){
          guideRoot.classList.remove('guide-function-focus');
          guideRoot.querySelectorAll('.guide-focus-selected,.guide-focus-open').forEach(el=>{
            el.classList.remove('guide-focus-selected','guide-focus-open');
          });
        }
      });
    });
  }

  const categoryButtons=qsa('[data-guide-category]');
  const categoryPanels=qsa('[data-guide-panel]');
  categoryButtons.forEach(btn=>btn.addEventListener('click',()=>{
    guideRoot.classList.remove('guide-function-focus');
    guideRoot.querySelectorAll('.guide-focus-selected,.guide-focus-open').forEach(el=>el.classList.remove('guide-focus-selected','guide-focus-open'));
    closeGuideAccordions();
    categoryButtons.forEach(x=>x.classList.toggle('active',x===btn));
    categoryPanels.forEach(x=>x.classList.toggle('active',x.dataset.guidePanel===btn.dataset.guideCategory));
    const panel=qs('[data-guide-panel="'+btn.dataset.guideCategory+'"]');
    if(panel){
      const first=panel.querySelector('[data-guide-model]');
      if(first){
        panel.querySelectorAll('[data-guide-model]').forEach(x=>x.classList.toggle('active',x===first));
        panel.querySelectorAll('[data-guide-detail]').forEach(x=>x.classList.toggle('active',x.dataset.guideDetail===first.dataset.guideModel));
      }
    }
  }));
  qsa('[data-guide-panel]').forEach(panel=>{
    const modelButtons=Array.from(panel.querySelectorAll('[data-guide-model]'));
    const details=Array.from(panel.querySelectorAll('[data-guide-detail]'));
    modelButtons.forEach(btn=>btn.addEventListener('click',()=>{
      guideRoot.classList.remove('guide-function-focus');
      guideRoot.querySelectorAll('.guide-focus-selected,.guide-focus-open').forEach(el=>el.classList.remove('guide-focus-selected','guide-focus-open'));
      closeGuideAccordions();
      modelButtons.forEach(x=>x.classList.toggle('active',x===btn));
      details.forEach(x=>x.classList.toggle('active',x.dataset.guideDetail===btn.dataset.guideModel));
    }));
  });
  const search=qs('#guideSearch');
  if(search) search.addEventListener('input',()=>{
    const q=search.value.trim().toLowerCase();
    qsa('#equipmentGuide .guide-model').forEach(btn=>{
      const key=btn.dataset.guideModel;
      const detail=qs('[data-guide-detail="'+key+'"]');
      const hay=(btn.textContent+' '+(detail?detail.textContent:'' )).toLowerCase();
      btn.classList.toggle('hidden',!!q&&!hay.includes(q));
    });
  });

  // Display previously saved model photos on the model-selection screen only.
  // Upload controls remain removed; existing browser-local images are preserved.
  const modelPhotoKey='electricalToolboxTerminalPhotos_v1';
  function renderModelPhotoDisplay(model){
    let saved={};
    try{saved=JSON.parse(localStorage.getItem(modelPhotoKey)||'{}')||{};}catch(e){}
    const title=qs('#guideModelPhotoTitle');
    if(title){
      const button=qs('[data-guide-model="'+model+'"]');
      title.textContent=(button?button.textContent.trim():model)+' 사진';
    }
    qsa('[data-model-photo]').forEach(box=>{
      const key=box.dataset.modelPhoto;
      const modelKey=key.replace(/^ig5a/,model);
      const src=saved[modelKey];
      const builtInImage=box.querySelector('img');
      const builtInSrc=box.dataset.defaultSrc || (builtInImage ? builtInImage.getAttribute('src') : '');
      if(builtInSrc) box.dataset.defaultSrc=builtInSrc;
      if(src){
        box.innerHTML='<img alt="등록된 인버터 사진" src="'+src+'">';
      }else if(builtInSrc){
        box.innerHTML='<img alt="기본 등록 인버터 사진" loading="eager" src="'+builtInSrc+'">';
      }else{
        box.innerHTML='<span>등록된 사진 없음</span>';
      }
    });
    qsa('[data-control-terminal-photo]').forEach(photo=>{
      // Reuse the exact photo already registered for this model in the existing app photo store.
      const savedTerminal=saved[model+'-terminal'];
      const empty=photo.parentElement ? photo.parentElement.querySelector('[data-control-terminal-empty]') : null;
      if(savedTerminal){
        photo.src=savedTerminal;
        photo.hidden=false;
        if(empty) empty.hidden=true;
      }else{
        photo.removeAttribute('src');
        photo.hidden=true;
        photo.alt=model.toUpperCase()+' 모델의 기존 단자대 사진 미등록';
        if(empty) empty.hidden=false;
      }
    });
  }
  renderModelPhotoDisplay('ig5a');
  qsa('[data-guide-model]').forEach(btn=>btn.addEventListener('click',()=>{
    renderModelPhotoDisplay(btn.dataset.guideModel);
  }));

  // Model-specific keypad/group photo manual. Photos only; existing IndexedDB records remain compatible.
  const manualDbName='electricalToolboxInverterManuals_v1';
  let manualDbPromise;
  function openManualDb(){
    if(manualDbPromise) return manualDbPromise;
    manualDbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open(manualDbName,1);
      req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('entries'))db.createObjectStore('entries',{keyPath:'id'});};
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    return manualDbPromise;
  }
  async function manualDb(action,value){
    const db=await openManualDb();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('entries',action==='getAll'?'readonly':'readwrite');
      const store=tx.objectStore('entries');
      const req=action==='getAll'?store.getAll():action==='put'?store.put(value):store.delete(value);
      let result;
      req.onsuccess=()=>{result=req.result;};
      req.onerror=()=>reject(req.error||new Error('IndexedDB request failed'));
      tx.oncomplete=()=>resolve(result);
      tx.onerror=()=>reject(tx.error||new Error('IndexedDB transaction failed'));
      tx.onabort=()=>reject(tx.error||new Error('IndexedDB transaction aborted'));
    });
  }
  const safeManualText=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const manualRoot=document.createElement('section');
  manualRoot.className='inv-manual-area';
  manualRoot.innerHTML=`<details class="inv-manual-shell"><summary>1. 키패드 조작법 • 그룹 코드 이동</summary>
    <div class="inv-manual-toolbar"><span>사진 매뉴얼</span></div>
    <div class="inv-manual-list" data-manual-list></div>
    <div class="inv-manual-editor">
      <label class="inv-photo-picker">사진 첨부 <input type="file" data-manual-files accept="image/*" multiple></label>
      <div class="inv-selected-files" data-selected-files aria-live="polite">사진을 선택하면 자동으로 저장됩니다.</div>
    </div>
    <div class="inv-manual-footer"><button type="button" class="inv-manual-close" data-manual-close>닫기</button></div>
    </details>`;
  qsa('[data-guide-detail]').forEach(detail=>{
    const photoManager=manualRoot.cloneNode(true);
    // A1000 already has a numbered keypad/group-navigation section. Nest the
    // photo manager inside that section so it does not create a duplicate item.
    if(detail.dataset.guideDetail==='yaskawa-a1000'){
      // Replace the legacy text-only keypad guide with the standard photo-manual manager.
      const keypadSection=detail.querySelector(':scope > details');
      if(keypadSection && /^1\.\s*키패드 조작법/.test(keypadSection.querySelector(':scope > summary')?.textContent.trim()||'')) keypadSection.remove();
      const heading=detail.querySelector('h3');
      if(heading) heading.insertAdjacentElement('afterend',photoManager);
    }else{
      const heading=detail.querySelector('h3');
      if(heading) detail.insertBefore(photoManager,heading.nextSibling);
    }
  });
  // EOCR: place the keypad/group photo manual directly below the product image,
  // then shift the existing EOCR section numbers down by one.
  const eocrDetail=qs('[data-guide-detail="eocr-dmpi"]');
  if(eocrDetail){
    const eocrManual=eocrDetail.querySelector('.inv-manual-area');
    const eocrProductPhoto=eocrDetail.querySelector('.eocr-display-photo');
    if(eocrManual && eocrProductPhoto) eocrProductPhoto.insertAdjacentElement('afterend',eocrManual);
    const eocrSections=Array.from(eocrDetail.querySelectorAll(':scope > details'));
    eocrSections.forEach((section,index)=>{
      const summary=section.querySelector(':scope > summary');
      if(!summary) return;
      const original=summary.textContent.trim().replace(/^\d+\.\s*/, '');
      summary.textContent=(index+2)+'. '+original;
    });
  }
  let selectedManualModel='ig5a';
  function readFile(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve({name:file.name,type:file.type,data:r.result});r.onerror=()=>reject(r.error);r.readAsDataURL(file);});}
  async function renderManuals(model){
    selectedManualModel=model;
    const area=qs('[data-guide-detail="'+model+'"] .inv-manual-area');if(!area)return;
    const list=area.querySelector('[data-manual-list]');
    try{
      const all=await manualDb('getAll');
      const entries=all.filter(x=>x.model===model && Array.isArray(x.photos) && x.photos.length)
        .sort((a,b)=>(a.created||0)-(b.created||0));
      const seen=new Set();
      const photos=[];
      entries.forEach(entry=>(entry.photos||[]).forEach(photo=>{
        if(!photo || !photo.data || seen.has(photo.data)) return;
        seen.add(photo.data); photos.push(photo);
      }));
      if(!photos.length){list.innerHTML='<p class="inv-manual-empty">등록된 사진이 없습니다.</p>';return;}
      const virtualId='all-'+model;
      list.innerHTML=`<section class="inv-manual-photo-set" data-entry-id="${virtualId}">
        <div class="inv-manual-entry-head"><span>${photos.length}장</span></div>
        ${photos.length>1?'<div class="inv-manual-swipe-hint" aria-label="사진을 좌우로 밀어 확인">↔ 사진을 좌우로 밀어 다음 사진 보기</div>':''}
        <div class="inv-manual-photos" role="region" aria-label="가로로 넘기는 사진 목록">${photos.map((photo,i)=>`<div class="inv-manual-photo-wrap"><button type="button" class="inv-manual-photo" data-gallery-model="${model}" data-gallery-index="${i}" aria-label="${i+1}번째 사진 확대"><img src="${photo.data}" alt="${safeManualText(photo.name||'설비 조작 사진')}" loading="lazy"></button><button type="button" class="inv-manual-image-delete" data-manual-photo-index="${i}" data-manual-photo-model="${model}" aria-label="${i+1}번째 매뉴얼 사진 삭제">사진 삭제</button></div>`).join('')}</div>
      </section>`;
    }catch(e){console.error('Manual photo load failed:',e);list.innerHTML='<p class="inv-manual-error">사진 저장소를 열 수 없습니다. 같은 브라우저와 사이트 주소인지 확인해 주세요.</p>';}
  }
  qsa('[data-guide-model]').forEach(btn=>btn.addEventListener('click',()=>renderManuals(btn.dataset.guideModel)));
  qsa('[data-manual-close]').forEach(btn=>btn.addEventListener('click',()=>{
    const panel=btn.closest('details.inv-manual-shell');if(panel)panel.open=false;
  }));
  qsa('[data-manual-files]').forEach(input=>{
    if(input.dataset.manualSaveBound==='1') return;
    input.dataset.manualSaveBound='1';
    input.addEventListener('change',async()=>{
      if(input.dataset.saving==='1') return;
      const area=input.closest('.inv-manual-area');
      const label=area?.querySelector('[data-selected-files]');
      const files=Array.from(input.files||[]);
      if(!files.length) return;
      const model=area?.closest('[data-guide-detail]')?.dataset.guideDetail||selectedManualModel;
      input.dataset.saving='1'; input.disabled=true;
      if(label) label.textContent=`사진 ${files.length}장 저장 중...`;
      try{
        const fresh=await Promise.all(files.map(readFile));
        const all=await manualDb('getAll');
        const oldEntries=all.filter(x=>x.model===model && Array.isArray(x.photos));
        const merged=[]; const seen=new Set();
        oldEntries.sort((a,b)=>(a.created||0)-(b.created||0)).forEach(entry=>(entry.photos||[]).forEach(photo=>{
          if(photo?.data && !seen.has(photo.data)){seen.add(photo.data);merged.push(photo);}
        }));
        fresh.forEach(photo=>{
          if(photo?.data && !seen.has(photo.data)){seen.add(photo.data);merged.push(photo);}
        });
        const canonicalId='invman-model-'+model;
        await manualDb('put',{id:canonicalId,model,photos:merged,created:Date.now()});
        // Delete legacy records only after the consolidated record is safely committed.
        for(const entry of oldEntries){
          if(entry.id!==canonicalId) await manualDb('delete',entry.id);
        }
        input.value='';
        if(label) label.textContent=`저장 완료 · 총 ${merged.length}장`;
        await renderManuals(model);
      }catch(e){
        console.error('Manual photo save failed:',e);
        if(label) label.textContent='저장 실패';
        alert('사진 저장에 실패했습니다. 브라우저 저장 공간 및 사이트 데이터 설정을 확인해 주세요.');
      }finally{input.dataset.saving='0';input.disabled=false;}
    });
  });
  qsa('[data-manual-list]').forEach(list=>list.addEventListener('click',async event=>{
    const imageDel=event.target.closest('[data-manual-photo-index]');
    if(imageDel){
      const model=imageDel.dataset.manualPhotoModel;
      const photoIndex=Number(imageDel.dataset.manualPhotoIndex);
      if(!confirm('키패드 조작법·그룹 코드 이동에 첨부한 이 사진을 삭제할까요?')) return;
      try{
        const all=await manualDb('getAll');
        const entries=all.filter(x=>x.model===model && Array.isArray(x.photos)).sort((a,b)=>(a.created||0)-(b.created||0));
        const merged=[];const seen=new Set();
        entries.forEach(entry=>(entry.photos||[]).forEach(photo=>{if(photo?.data&&!seen.has(photo.data)){seen.add(photo.data);merged.push(photo);}}));
        if(photoIndex<0 || photoIndex>=merged.length) return;
        merged.splice(photoIndex,1);
        const canonicalId='invman-model-'+model;
        if(merged.length) await manualDb('put',{id:canonicalId,model,photos:merged,created:Date.now()});
        else await manualDb('delete',canonicalId);
        for(const entry of entries){if(entry.id!==canonicalId) await manualDb('delete',entry.id);}
        await renderManuals(model);
      }catch(err){console.error('Manual image delete failed:',err);alert('매뉴얼 사진 삭제에 실패했습니다.');}
      return;
    }
    const del=event.target.closest('[data-manual-delete]');
    if(del){if(confirm('이 사진 묶음을 삭제할까요?')){await manualDb('delete',del.dataset.manualDelete);await renderManuals(selectedManualModel);}return;}
    const photoButton=event.target.closest('[data-gallery-model],[data-gallery-entry]');if(!photoButton)return;
    let galleryPhotos=[];
    if(photoButton.dataset.galleryModel){
      const all=await manualDb('getAll'); const seen=new Set();
      all.filter(x=>x.model===photoButton.dataset.galleryModel).sort((a,b)=>(a.created||0)-(b.created||0))
        .forEach(entry=>(entry.photos||[]).forEach(photo=>{if(photo?.data&&!seen.has(photo.data)){seen.add(photo.data);galleryPhotos.push(photo);}}));
    }else{
      const entry=(await manualDb('getAll')).find(x=>x.id===photoButton.dataset.galleryEntry);
      galleryPhotos=entry?.photos||[];
    }
    if(!galleryPhotos.length)return;
    let index=Number(photoButton.dataset.galleryIndex)||0;
    const modal=document.createElement('div');modal.className='inv-gallery-modal';modal.innerHTML=`<div class="inv-gallery-box" role="dialog" aria-modal="true"><button type="button" class="inv-gallery-close" aria-label="닫기">×</button><button type="button" class="inv-gallery-prev" aria-label="이전 사진">‹</button><img class="inv-gallery-image" alt="인버터 조작 사진"><button type="button" class="inv-gallery-next" aria-label="다음 사진">›</button><div class="inv-gallery-caption"></div></div>`;
    document.body.appendChild(modal);
    const update=()=>{const ph=galleryPhotos[index];modal.querySelector('img').src=ph.data;modal.querySelector('.inv-gallery-caption').textContent=`${index+1} / ${galleryPhotos.length}`;};
    modal.querySelector('.inv-gallery-close').onclick=()=>modal.remove();modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
    modal.querySelector('.inv-gallery-prev').onclick=()=>{index=(index-1+galleryPhotos.length)%galleryPhotos.length;update();};modal.querySelector('.inv-gallery-next').onclick=()=>{index=(index+1)%galleryPhotos.length;update();};
    const keyHandler=e=>{if(e.key==='Escape'){modal.remove();document.removeEventListener('keydown',keyHandler);}if(e.key==='ArrowRight')modal.querySelector('.inv-gallery-next').click();if(e.key==='ArrowLeft')modal.querySelector('.inv-gallery-prev').click();};document.addEventListener('keydown',keyHandler);modal.querySelector('.inv-gallery-close').addEventListener('click',()=>document.removeEventListener('keydown',keyHandler));update();
  }));
  const refreshVisibleManual=()=>{
    const activePanel=qs('[data-guide-panel].active');
    const activeModel=activePanel?.querySelector('[data-guide-model].active')?.dataset.guideModel;
    if(activeModel) renderManuals(activeModel);
  };
  qsa('[data-tab="equipmentGuide"]').forEach(tab=>tab.addEventListener('click',()=>setTimeout(refreshVisibleManual,0)));
  qsa('[data-guide-category]').forEach(btn=>btn.addEventListener('click',()=>setTimeout(refreshVisibleManual,0)));
  renderManuals('ig5a');
}

function initTabs(){
  const app=document.querySelector('.app');
  const menu=document.querySelector('.menu-list');
  const panels=qsa('.panel');
  const menuButtons=qsa('.menu-item.tab');
  if(!app || !menu || !menuButtons.length) return;

  function showFunctionMenu(){
    try { resetIndividualMaterialPage(); }
    catch(e) { console.error('Material reset skipped:',e); }
    app.classList.remove('feature-open');
    menuButtons.forEach(b=>{b.classList.remove('active');b.setAttribute('aria-pressed','false');});
    panels.forEach(p=>p.classList.remove('active'));
    menu.classList.remove('hidden');
    window.scrollTo({top:0,behavior:'auto'});
  }
  panels.forEach(panel=>{
    let back=panel.querySelector('.back-to-menu');
    if(!back){
      back=document.createElement('button');
      back.type='button'; back.className='secondary back-to-menu';
      back.textContent='← 기능 메뉴로 돌아가기';
      panel.insertBefore(back,panel.firstChild);
    }
    back.onclick=(e)=>{e.preventDefault();showFunctionMenu();};
    if(panel.id==='saving' && !panel.querySelector('.saving-nav-row')){
      const navRow=document.createElement('div'); navRow.className='saving-nav-row';
      panel.insertBefore(navRow,back); navRow.appendChild(back);
      const archiveButton=document.createElement('button');
      archiveButton.type='button'; archiveButton.id='savingArchiveToggle';
      archiveButton.className='secondary saving-archive-icon-btn';
      archiveButton.setAttribute('aria-label','전력절감 검토자료 관리 열기');
      archiveButton.setAttribute('aria-expanded','false');
      archiveButton.setAttribute('aria-controls','savingArchivePanel');
      archiveButton.title='저장된 검토자료';
      archiveButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5h16v12H4zM3 4.5h18v3H3zM9 11h6"/></svg>';
      const refreshButton=document.createElement('button');
      refreshButton.type='button'; refreshButton.id='refreshSavingView';
      refreshButton.className='secondary saving-refresh-btn';
      refreshButton.setAttribute('aria-label','전력절감 화면 초기화');
      refreshButton.title='첫 화면으로';
      refreshButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>';
      navRow.appendChild(refreshButton);
      navRow.appendChild(archiveButton);
    }
  });
  // Delegation keeps navigation alive even if an optional feature initializer fails.
  menu.addEventListener('click',e=>{
    const btn=e.target.closest('.menu-item.tab[data-tab]');
    if(!btn || !menu.contains(btn)) return;
    e.preventDefault();
    if(btn.dataset.tab==='materialIndividual'){
      try { resetIndividualMaterialPage(); } catch(err) { console.error('Material reset skipped:',err); }
    }
    menuButtons.forEach(b=>{const active=b===btn;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active?'true':'false');});
    panels.forEach(p=>p.classList.toggle('active',p.id===btn.dataset.tab));
    app.classList.add('feature-open');
    menu.classList.add('hidden');
    window.scrollTo({top:0,behavior:'auto'});
  });
  menuButtons.forEach((b,i)=>{const n=b.querySelector('.menu-number');if(n)n.textContent=String(i+1).padStart(2,'0');b.setAttribute('aria-pressed','false');});
  showFunctionMenu();
}

function won(n){return Math.round(Number(n)||0).toLocaleString('ko-KR')+'원'}
function num(n,d=1){return (Number(n)||0).toLocaleString('ko-KR',{maximumFractionDigits:d})}
function esc(s){return String(s??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));}


// ===== Converter =====
const AWG_SQ_TABLE = [
  {awg:'26', sq:0.13}, {awg:'24', sq:0.20}, {awg:'22', sq:0.33}, {awg:'20', sq:0.52},
  {awg:'18', sq:0.82}, {awg:'16', sq:1.31}, {awg:'14', sq:2.08}, {awg:'12', sq:3.31},
  {awg:'10', sq:5.26}, {awg:'8', sq:8.37}, {awg:'6', sq:13.3}, {awg:'4', sq:21.2},
  {awg:'2', sq:33.6}, {awg:'1', sq:42.4}, {awg:'1/0', sq:53.5}, {awg:'2/0', sq:67.4},
  {awg:'3/0', sq:85.0}, {awg:'4/0', sq:107.2}
];
let converterLock = false;
function setVal(id, val, digits=2){ const el=$(id); if(el) el.value = Number.isFinite(Number(val)) ? Number(val).toFixed(digits).replace(/\.00$/,'').replace(/(\.\d)0$/,'$1') : ''; }
function initConverter(){
  if(!$('convHp')) return;
  const converterPanel=$('converter'),converterMenu=$('converterMenu'),backButton=$('converterBack');
  let converterButtons=qsa('#converterMenu [data-converter]');
  // v10.39.0: converter order is fixed by index.html; ignore legacy saved ordering.
  const updateConverterNumbers=()=>converterButtons.forEach((b,i)=>{let n=b.querySelector('.converter-number');if(!n){n=document.createElement('span');n.className='converter-number';b.prepend(n);}n.textContent=String(i+1).padStart(2,'0');});
  updateConverterNumbers();
  // v10.43.0: enter converter with no item selected; show only the converter list.
  converterButtons.forEach(btn=>{btn.classList.remove('active');btn.setAttribute('aria-pressed','false');});
  qsa('#converter .converter-detail').forEach(box=>{box.classList.add('hidden');box.setAttribute('aria-hidden','true');});
  converterPanel.classList.remove('converter-detail-open');
  converterMenu.classList.remove('hidden');
  backButton?.classList.add('hidden');
  const showConverter=id=>{let found=false;converterButtons.forEach(x=>{const active=x.dataset.converter===id;x.classList.toggle('active',active);x.setAttribute('aria-pressed',active?'true':'false');if(active)found=true;});qsa('#converter .converter-detail').forEach(box=>{const visible=box.id===id;box.classList.toggle('hidden',!visible);box.setAttribute('aria-hidden',visible?'false':'true');});converterPanel.classList.toggle('converter-detail-open',found);converterMenu.classList.toggle('hidden',found);backButton?.classList.toggle('hidden',!found);return found;};
  converterButtons.forEach(btn=>{btn.setAttribute('aria-pressed','false');btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();showConverter(btn.dataset.converter);});});
  backButton?.addEventListener('click',()=>{converterButtons.forEach(b=>b.classList.remove('active'));qsa('#converter .converter-detail').forEach(box=>{box.classList.add('hidden');box.setAttribute('aria-hidden','true');});converterPanel.classList.remove('converter-detail-open');converterMenu.classList.remove('hidden');backButton.classList.add('hidden');});
  const plcIds=['plcRaw','plcRawMin','plcRawMax','plcEngMin','plcEngMax','plcUnit'];plcIds.forEach(id=>$(id)?.addEventListener('input',calcPlcScaling));
  ['ctPrimary','ctSecondary','ctMeasured'].forEach(id=>{ $(id)?.addEventListener('input',calcCtCurrent); $(id)?.addEventListener('change',calcCtCurrent); });
  $('convAwg').innerHTML = '<option value="">선택</option>' + AWG_SQ_TABLE.map(x=>`<option value="${x.awg}">AWG ${x.awg}</option>`).join('');
  $('convSq').innerHTML = '<option value="">선택</option>' + AWG_SQ_TABLE.map(x=>`<option value="${x.sq}">${x.sq} SQ</option>`).join('');
  $('convHp').addEventListener('input', ()=>{ if(converterLock) return; converterLock=true; const hp=Number($('convHp').value); setVal('convKw', hp>0 ? hp*0.746 : '', 3); converterLock=false; });
  $('convKw').addEventListener('input', ()=>{ if(converterLock) return; converterLock=true; const kw=Number($('convKw').value); setVal('convHp', kw>0 ? kw/0.746 : '', 3); converterLock=false; });
  $('convMa').addEventListener('input', ()=>{ if(converterLock) return; converterLock=true; const ma=Number($('convMa').value); setVal('convPercent', Number.isFinite(ma) ? (ma-4)/16*100 : '', 2); converterLock=false; });
  $('convPercent').addEventListener('input', ()=>{ if(converterLock) return; converterLock=true; const pct=Number($('convPercent').value); setVal('convMa', Number.isFinite(pct) ? 4+(pct/100*16) : '', 3); converterLock=false; });
  $('convHzPercentHz')?.addEventListener('input', calcPercentFromHz);
  $('convHzPercentPct')?.addEventListener('input', calcHzFromPercent);
  $('convHz').addEventListener('input', calcHzRpmFromHz);
  $('convRpm').addEventListener('input', calcHzRpmFromRpm);
  $('convPoles').addEventListener('change', ()=>{ if($('convHz').value) calcHzRpmFromHz(); else if($('convRpm').value) calcHzRpmFromRpm(); });
  $('convAwg').addEventListener('change', ()=>{ const r=AWG_SQ_TABLE.find(x=>x.awg===$('convAwg').value); $('convSq').value = r ? String(r.sq) : ''; });
  $('convSq').addEventListener('change', ()=>{ const r=AWG_SQ_TABLE.find(x=>String(x.sq)===$('convSq').value); $('convAwg').value = r ? r.awg : ''; });
  $('convReset').addEventListener('click', ()=>{['convHp','convKw','convMa','convPercent','convHz','convRpm','convHzPercentHz','convHzPercentPct','plcRaw','plcUnit','ctPrimary','ctMeasured'].forEach(id=>{if($(id))$(id).value='';});$('convAwg').value='';$('convSq').value='';$('convPoles').value='4';$('plcRawMin').value='0';$('plcRawMax').value='16000';$('plcEngMin').value='0';$('plcEngMax').value='100';$('ctSecondary').value='5';calcPlcScaling();calcCtCurrent();});
}
function calcPlcScaling(){const raw=Number($('plcRaw').value),rmin=Number($('plcRawMin').value),rmax=Number($('plcRawMax').value),emin=Number($('plcEngMin').value),emax=Number($('plcEngMax').value),unit=$('plcUnit').value.trim();const out=$('plcResult');if($('plcRaw').value===''||$('plcRawMin').value===''||$('plcRawMax').value===''||$('plcEngMin').value===''||$('plcEngMax').value===''||rmax===rmin){out.textContent='-';return;}const value=emin+(raw-rmin)*(emax-emin)/(rmax-rmin);out.textContent=Number.isFinite(value)?`${value.toLocaleString('ko-KR',{maximumFractionDigits:3})}${unit?' '+unit:''}`:'입력값 확인';}
function calcCtCurrent(){const p=Number($('ctPrimary').value),s=Number($('ctSecondary').value),m=Number($('ctMeasured').value),out=$('ctResult');if(!$('ctPrimary').value||!$('ctMeasured').value||p<=0||s<=0){out.textContent='-';return;}const value=m*p/s;out.textContent=`${value.toLocaleString('ko-KR',{maximumFractionDigits:2})} A`; }

function calcPercentFromHz(){ if(converterLock) return; converterLock=true; const hz=Number($('convHzPercentHz').value); setVal('convHzPercentPct', $('convHzPercentHz').value!=='' ? hz/60*100 : '', 2); converterLock=false; }
function calcHzFromPercent(){ if(converterLock) return; converterLock=true; const pct=Number($('convHzPercentPct').value); setVal('convHzPercentHz', $('convHzPercentPct').value!=='' ? pct/100*60 : '', 2); converterLock=false; }
function calcHzRpmFromHz(){ if(converterLock) return; converterLock=true; const hz=Number($('convHz').value), poles=Number($('convPoles').value)||4; setVal('convRpm', hz>0 ? 120*hz/poles : '', 0); converterLock=false; }
function calcHzRpmFromRpm(){ if(converterLock) return; converterLock=true; const rpm=Number($('convRpm').value), poles=Number($('convPoles').value)||4; setVal('convHz', rpm>0 ? rpm*poles/120 : '', 2); converterLock=false; }

// ===== Material =====
function initMaterial(){
  $('matMotor').innerHTML = MOTOR_SIZES.map(m=>`<option value="${m.kw}">${m.kw}kW / ${m.hp}HP</option>`).join('');
  $('matMotor').value = '2.2';
  $('matInputMode').addEventListener('change', updateMatMode);
  $('matBtn').addEventListener('click', recommendMaterial);
  $('matReset').addEventListener('click', ()=>{$('matInputMode').value='direct';$('matKw').value='';$('matPhase').value='three';$('matPf').value='0.90';$('matEff').value='0.85';updateMatMode();$('matResult').classList.add('hidden');});
  updateMatMode();
}
function updateMatMode(){ const motor=$('matInputMode').value==='motor'; $('matDirectWrap').classList.toggle('hidden',motor); $('matMotorWrap').classList.toggle('hidden',!motor); $('matEff').readOnly=!motor; if(!motor) $('matEff').value='1.00'; else if(Number($('matEff').value)>=1) $('matEff').value='0.85'; }
function pickBreaker(a){return BREAKER_RATINGS.find(x=>x>=a) || BREAKER_RATINGS[BREAKER_RATINGS.length-1];}
function pickFrame(at){return (BREAKER_FRAMES.find(f=>at<=f.max)||BREAKER_FRAMES[BREAKER_FRAMES.length-1]).frame;}
function pickCable(inA){return CABLES.find(c=>c.iz>=inA) || CABLES[CABLES.length-1];}

function compressionLugBySq(sq){
  const v=Number(sq);
  const rows=[
    {max:1.5, lug:'R1.5', range:'1.5SQ 이하', bolts:['M3','M4','M5']},
    {max:2.5, lug:'R2.5', range:'2.5SQ', bolts:['M4','M5','M6']},
    {max:4, lug:'R4', range:'4SQ', bolts:['M4','M5','M6']},
    {max:6, lug:'R6', range:'6SQ', bolts:['M5','M6','M8']},
    {max:10, lug:'R10', range:'10SQ', bolts:['M6','M8','M10']},
    {max:16, lug:'R16', range:'16SQ', bolts:['M6','M8','M10']},
    {max:25, lug:'R25', range:'25SQ', bolts:['M8','M10','M12']},
    {max:35, lug:'R35', range:'35SQ', bolts:['M8','M10','M12']},
    {max:50, lug:'R50', range:'50SQ', bolts:['M8','M10','M12']},
    {max:70, lug:'R70', range:'70SQ', bolts:['M10','M12']},
    {max:95, lug:'R95', range:'95SQ', bolts:['M10','M12','M14']}
  ];
  return rows.find(r=>v<=r.max) || {lug:'기기 단자규격 확인', range:'제조사 확인', bolts:['제조사 확인']};
}
function terminalRecommendation(sq){
  const r=compressionLugBySq(sq);
  return r.lug.includes('확인') ? r.lug : `${r.lug} (볼트 ${r.bolts.join(' / ')} 확인)`;
}
function isSqInTerminalBlockRange(block,sq){
  const v=Number(sq);
  return !!block && v>=Number(block.minSq) && v<=Number(block.maxSq);
}

function recommendMaterial(){
  try{
    const phase=$('matPhase').value, motor=$('matInputMode').value==='motor';
    const kw=motor?Number($('matMotor').value):Number($('matKw').value);
    if(!(kw>0)) throw new Error('부하용량을 입력하세요.');
    // 단상 2선식은 KEC 핸드북 부록 표 A230-1-2의 XLPE 2개 부하도체 데이터를 사용한다.
    const pf=Number($('matPf').value), eff=motor?Number($('matEff').value):1;
    if(!(pf>0&&pf<=1&&eff>0&&eff<=1)) throw new Error('역률과 효율은 0 초과 1 이하로 입력하세요.');
    const v=phase==='three'?380:220;
    const ib=phase==='three'?(kw*1000/(Math.sqrt(3)*v*pf*eff)):(kw*1000/(v*pf*eff));
    const method=$('matKecMethod')?.value||'B2', temp=Number($('matKecTemp')?.value||30), group=Number($('matKecGroup')?.value||1);
    const cableType=$('matCableType')?.value||'CV';
    const at=BREAKER_RATINGS.slice().sort((a,b)=>a-b).find(a=>a>=ib);
    if(!at) throw new Error('입력 전류에 대응하는 등록 차단기 정격이 없습니다.');
    const loaded=phase==='three'?3:2;
    const candidates=IND_CABLE_SIZES.map(sq=>({sq,data:getKecAmpacity(cableType,sq,method,temp,group,Number($('matKecSoilFactor')?.value||1),loaded)})).filter(x=>x.data.ok&&x.data.iz>=at);
    if(!candidates.length) throw new Error('선택한 KEC 조건에서 차단기 정격 이상을 만족하는 케이블 기준값이 없습니다. 공사방법·온도·집합 조건 또는 케이블 굵기를 재검토하세요.');
    const cable=candidates[0], iz=cable.data.iz;
    const loc=LOCATION_RULES[$('matLocation').value], conduitType=loc.conduitType;
    const conduitSize=cable.sq<=4?22:cable.sq<=10?28:cable.sq<=25?36:cable.sq<=50?42:54;
    const fit=CONDUIT_ACCESSORIES[conduitType].fittings(conduitSize);
    const checks=coordinationRows(ib,at,iz);
    const coordOk=checks.every(x=>x.ok);
    const totalCorrection=cable.data.tempFactor*cable.data.groupFactor;
    const correctedAmpacityRow=Math.abs(totalCorrection-1)<1e-9?'':`<tr><th>보정 후 허용전류 Iz</th><td>${num(iz,1)}A</td></tr>`;
    $('matResult').innerHTML=`<div class="card"><h3>KEC 기준 자재 선정 결과</h3><div class="actions"><button class="secondary" onclick="copyElementText('matResult')">결과 복사</button></div>
      <div class="table-wrap"><table class="report-table"><tbody><tr><th>전원 방식</th><td>${phase==='three'?'삼상 380V':'단상 220V'}</td></tr><tr><th>부하용량</th><td>${num(kw,2)}kW${motor?' (모터 부하)':''}</td></tr><tr><th>설계전류 Ib</th><td>${num(ib,2)}A</td></tr><tr><th>차단기 후보 In</th><td>${at}A (표준 정격 후보)</td></tr><tr><th>케이블</th><td>${cableType} ${phase==='three'?'4C':'3C'} × ${cable.sq}SQ</td></tr><tr><th>부하도체 수</th><td>${loaded}개 (${phase==='three'?'삼상 3상선':'단상 L·N 2선'} 기준, 보호도체 PE는 부하도체 수에서 제외)</td></tr><tr><th>기준 허용전류</th><td>${num(cable.data.base,1)}A</td></tr><tr><th>적용 허용전류표</th><td>${cable.data.tableSource}</td></tr>${correctedAmpacityRow}<tr><th>공사방법</th><td>${KEC_METHOD_NAMES[method]}</td></tr><tr><th>온도 / 집합 보정</th><td>${temp}℃ / ${num(group,2)}</td></tr><tr><th>압착단자 참고</th><td>${terminalRecommendation(cable.sq)} (기기 단자 치수 확인 필수)</td></tr><tr><th>단자대 참고</th><td>${at<=30?'30A':at<=60?'60A':at<=100?'100A':at<=200?'200A':'제조사 정격 확인'} / ${phase==='three'?'4P':'2P'} (제조사 정격 확인)</td></tr><tr><th>전선관 참고</th><td>${conduitType}${conduitSize} · ${fit.connector}, ${fit.insert}, ${fit.saddle}</td></tr></tbody></table></div>
      <div class="basis"><b>KEC 212.4.1 기본조건 Ib ≤ In ≤ Iz: ${coordOk?'충족':'미충족'}</b><br>${checks.map(c=>`${c.label}: ${c.ok?'충족':'미충족'} (${c.detail})`).join('<br>')}<br><br>본 결과는 Cu XLPE 90℃, ${loaded}개 부하도체(${phase==='three'?'삼상':'단상'}), 선택 공사방법 및 입력 보정조건에 따른 후보입니다. 적용 기준표: ${cable.data.tableSource}. I₂ ≤ 1.45Iz, 단락보호, 차단용량, 전압강하, 기동전류, 실제 케이블 심수·단자온도 및 제조사 형번은 별도 검토해야 합니다. 모터는 실제 설계전류와 기동·보호 방식에 따라 재검토하세요.</div>
      <div class="basis">압착단자·단자대·전선관 부속의 세부 치수와 정격은 KEC가 일괄 지정하지 않습니다. 해당 항목은 케이블 단면적과 기기 단자 치수, 제품 제조사 카탈로그 및 관련 제품규격으로 최종 확인합니다.</div></div>`;
    $('matResult').classList.remove('hidden');
  }catch(e){alert(e.message)}
}
// ===== KEC ampacity reference dataset and coordination =====
// Cu XLPE/EPR 90℃, 2개 부하도체, 기중 30℃ / 지중 20℃, 1회로.
// 출처: KEC 핸드북 부록 표 A230-1-2(b), 인쇄면 965 / KS C IEC 60364-5-52 표 B.52.3.
// 열 순서: A1, A2, B1, B2, C, D1, D2. 값이 없는 조합은 null로 유지한다.
const KEC_AMPACITY_90C_CU_2LOADED = {
"1.5":{"A1":19,"A2":18.5,"B1":23,"B2":22,"C":24,"D1":25,"D2":27},
"2.5":{"A1":26,"A2":25,"B1":31,"B2":30,"C":33,"D1":33,"D2":35},
"4":{"A1":35,"A2":33,"B1":42,"B2":40,"C":45,"D1":43,"D2":46},
"6":{"A1":45,"A2":42,"B1":54,"B2":51,"C":58,"D1":53,"D2":58},
"10":{"A1":61,"A2":57,"B1":75,"B2":69,"C":80,"D1":71,"D2":77},
"16":{"A1":81,"A2":76,"B1":100,"B2":91,"C":107,"D1":91,"D2":100},
"25":{"A1":106,"A2":99,"B1":133,"B2":119,"C":138,"D1":116,"D2":129},
"35":{"A1":131,"A2":121,"B1":164,"B2":146,"C":171,"D1":139,"D2":155},
"50":{"A1":158,"A2":145,"B1":198,"B2":175,"C":209,"D1":164,"D2":183},
"70":{"A1":200,"A2":183,"B1":253,"B2":221,"C":269,"D1":203,"D2":225},
"95":{"A1":241,"A2":220,"B1":306,"B2":265,"C":328,"D1":239,"D2":270},
"120":{"A1":278,"A2":253,"B1":354,"B2":305,"C":382,"D1":271,"D2":306},
"150":{"A1":318,"A2":290,"B1":393,"B2":334,"C":441,"D1":306,"D2":343},
"185":{"A1":362,"A2":329,"B1":449,"B2":384,"C":506,"D1":343,"D2":387},
"240":{"A1":424,"A2":386,"B1":528,"B2":459,"C":599,"D1":395,"D2":448},
"300":{"A1":486,"A2":442,"B1":603,"B2":532,"C":693,"D1":446,"D2":502}
};
// Cu conductor, XLPE 90°C, one circuit, 3 loaded conductors; air 30°C / soil 20°C.
// Reference transcription from KEC Handbook Appendix 230-1 / KS C IEC 60364-5-52 Annex B.
const KEC_AMPACITY_90C_CU_3LOADED = {"1.5":{"A1":17,"A2":16.5,"B1":20,"B2":19.5,"C":22,"D1":22,"D2":23,"E":23,"F_TRI":null,"F_FLAT":null,"G_H":null,"G_V":null},"2.5":{"A1":23,"A2":22,"B1":28,"B2":26,"C":30,"D1":28,"D2":30,"E":32,"F_TRI":null,"F_FLAT":null,"G_H":null,"G_V":null},"4":{"A1":31,"A2":30,"B1":37,"B2":35,"C":40,"D1":36,"D2":39,"E":42,"F_TRI":null,"F_FLAT":null,"G_H":null,"G_V":null},"6":{"A1":40,"A2":38,"B1":48,"B2":44,"C":52,"D1":44,"D2":49,"E":54,"F_TRI":null,"F_FLAT":null,"G_H":null,"G_V":null},"10":{"A1":54,"A2":51,"B1":66,"B2":60,"C":71,"D1":58,"D2":65,"E":75,"F_TRI":null,"F_FLAT":null,"G_H":null,"G_V":null},"16":{"A1":73,"A2":68,"B1":88,"B2":80,"C":96,"D1":75,"D2":84,"E":100,"F_TRI":null,"F_FLAT":null,"G_H":null,"G_V":null},"25":{"A1":95,"A2":89,"B1":117,"B2":105,"C":119,"D1":96,"D2":107,"E":127,"F_TRI":135,"F_FLAT":141,"G_H":182,"G_V":161},"35":{"A1":117,"A2":109,"B1":144,"B2":128,"C":147,"D1":115,"D2":129,"E":158,"F_TRI":169,"F_FLAT":176,"G_H":226,"G_V":201},"50":{"A1":141,"A2":130,"B1":175,"B2":154,"C":179,"D1":135,"D2":153,"E":192,"F_TRI":207,"F_FLAT":216,"G_H":275,"G_V":246},"70":{"A1":179,"A2":164,"B1":222,"B2":194,"C":229,"D1":167,"D2":188,"E":246,"F_TRI":268,"F_FLAT":279,"G_H":353,"G_V":318},"95":{"A1":216,"A2":197,"B1":269,"B2":233,"C":278,"D1":197,"D2":226,"E":298,"F_TRI":328,"F_FLAT":342,"G_H":430,"G_V":389},"120":{"A1":249,"A2":227,"B1":312,"B2":268,"C":322,"D1":223,"D2":257,"E":346,"F_TRI":383,"F_FLAT":400,"G_H":500,"G_V":454},"150":{"A1":285,"A2":259,"B1":342,"B2":300,"C":371,"D1":251,"D2":287,"E":399,"F_TRI":444,"F_FLAT":464,"G_H":577,"G_V":527},"185":{"A1":324,"A2":295,"B1":384,"B2":340,"C":424,"D1":281,"D2":324,"E":456,"F_TRI":510,"F_FLAT":533,"G_H":661,"G_V":605},"240":{"A1":380,"A2":346,"B1":450,"B2":398,"C":500,"D1":324,"D2":375,"E":538,"F_TRI":607,"F_FLAT":634,"G_H":781,"G_V":719},"300":{"A1":435,"A2":396,"B1":514,"B2":455,"C":576,"D1":365,"D2":419,"E":621,"F_TRI":703,"F_FLAT":736,"G_H":902,"G_V":833},"400":{"A1":null,"A2":null,"B1":null,"B2":null,"C":null,"D1":null,"D2":null,"E":null,"F_TRI":823,"F_FLAT":868,"G_H":1085,"G_V":1008},"500":{"A1":null,"A2":null,"B1":null,"B2":null,"C":null,"D1":null,"D2":null,"E":null,"F_TRI":946,"F_FLAT":998,"G_H":1253,"G_V":1169},"630":{"A1":null,"A2":null,"B1":null,"B2":null,"C":null,"D1":null,"D2":null,"E":null,"F_TRI":1088,"F_FLAT":1151,"G_H":1454,"G_V":1362}};
// PVC 70°C / Cu / 3 loaded conductors / reference method B2 / 30°C air.
// Reference: KS C IEC 60364-5-52 Annex B, Table B.52.4.
const IEC_PVC_70C_CU_3LOADED_B2 = {"1.5":15,"2.5":20,"4":27,"6":34,"10":46,"16":62,"25":80,"35":99,"50":118,"70":149,"95":179,"120":206,"150":225,"185":255,"240":297,"300":339};
const CABLE_TYPE_OPTIONS = [
  {value:"CV",label:"CV (XLPE 90℃)",family:"XLPE",note:"구리 XLPE 절연, B2 기준표"},
  {value:"FCV",label:"F-CV (XLPE 90℃)",family:"XLPE",note:"난연 CV 계열, 실제 제품 규격 확인"},
  {value:"TFRCV",label:"TFR-CV (XLPE 90℃)",family:"XLPE",note:"트레이용 난연 CV 계열, 실제 제품 규격 확인"},
  {value:"IV",label:"IV (PVC 70℃)",family:"PVC",note:"구리 PVC 절연, B2 기준표"}
];

function cableTypeInfo(type){return CABLE_TYPE_OPTIONS.find(x=>x.value===type)||CABLE_TYPE_OPTIONS[0];}
function cableAmpacity(sq,type){
  // 공통 호출부(전압강하·차단기·케이블 화면)도 KEC/KS C IEC 기준표로 통일.
  // 공사방법 B2, 기중 30℃, 집합 보정 1.0, Cu XLPE 90℃, 3개 부하도체의 기준 조건.
  const info=cableTypeInfo(type);
  const data=getKecAmpacity(type,Number(sq),'B2',30,1,1,3);
  return data.ok?{...data,insulation:'XLPE 90℃',typeInfo:info}:{...data,typeInfo:info};
}

const KEC_METHOD_NAMES={A1:'A1 단열벽 전선관·단심',A2:'A2 단열벽 전선관·다심',B1:'B1 일반 벽체 전선관·단심',B2:'B2 일반 벽체 전선관·다심',C:'C 벽면 직접 고정',D1:'D1 지중 관로',D2:'D2 직접 매설',E:'E 기중·다심',F_TRI:'F 삼각 밀착',F_FLAT:'F 평면 밀착',G_H:'G 수평 이격',G_V:'G 수직 이격'};
const KEC_XLPE_AIR_TEMP_FACTOR={20:1.08,25:1.04,30:1.00,35:0.96,40:0.91,45:0.87,50:0.82,55:0.76,60:0.71,65:0.65,70:0.58,75:0.50,80:0.41};
function getKecAmpacity(type,sq,method,temp,group,soilFactor,loaded){
  if(!['CV','FCV'].includes(type)) return {ok:false,reason:'현재 자동 기준표는 구리도체 XLPE 90℃ CV/F-CV만 지원합니다. HIV/HFIX/KIV는 해당 절연체의 공식 허용전류표 값을 별도로 확인해야 합니다.'};
  if(![2,3].includes(Number(loaded))) return {ok:false,reason:'현재 내장 기준표는 2개 또는 3개 부하도체 조건만 지원합니다. 그 외 조건은 해당 KEC/KS 원표를 별도로 확인해야 합니다.'};
  const table=Number(loaded)===2?KEC_AMPACITY_90C_CU_2LOADED:KEC_AMPACITY_90C_CU_3LOADED;
  const base=table[String(sq)]?.[method];
  if(!(Number(base)>0)) return {ok:false,reason:'선택한 SQ·공사방법 조합은 기준표에 값이 없습니다. 임의 보간하지 않고 수동 확인이 필요합니다.'};
  const t=Number(temp), gf=Number(group), sf=Number(soilFactor);
  if(!(gf>0&&gf<=1.5)) return {ok:false,reason:'집합 보정계수는 0 초과 1.5 이하로 입력하세요.'};
  let tf=1, tempBasis='';
  if(method==='D1'||method==='D2'){
    if(!(sf>0&&sf<=1.5)) return {ok:false,reason:'지중온도 보정계수를 확인하세요.'};
    tf=sf; tempBasis=`지중온도 보정계수 ${sf}`;
  }else{
    if(!Object.prototype.hasOwnProperty.call(KEC_XLPE_AIR_TEMP_FACTOR,t)) return {ok:false,reason:'지원하지 않는 주위온도입니다.'};
    tf=KEC_XLPE_AIR_TEMP_FACTOR[t]; tempBasis=`기중 ${t}℃ 보정계수 ${tf}`;
  }
  const iz=Number(base)*tf*gf;
  return {ok:true,base:Number(base),tempFactor:tf,groupFactor:gf,iz,methodName:KEC_METHOD_NAMES[method],tempBasis,loadedConductors:Number(loaded),tableSource:Number(loaded)===2?'KEC 핸드북 부록 표 A230-1-2(b) / KS C IEC 60364-5-52 표 B.52.3':'KEC 핸드북 부록 표 A230-1-2(d) / KS C IEC 60364-5-52 표 B.52.5'};
}
function coordinationRows(ib,inn,iz){
  const checks=[];
  if(ib>0&&inn>0) checks.push({label:'설계전류 ≤ 차단기 정격 (Ib ≤ In)',ok:ib<=inn,detail:`${num(ib,2)} A ≤ ${num(inn,1)} A`});
  if(inn>0) checks.push({label:'차단기 정격 ≤ 보정 허용전류 (In ≤ Iz)',ok:inn<=iz,detail:`${num(inn,1)} A ≤ ${num(iz,2)} A`});
  return checks;
}
function kecAmpacityResultHtml(data,ib,inn,label){
  if(!data.ok) return `<p class="basis"><span class="badge warn">자동 산정 불가</span> ${esc(data.reason)}</p>`;
  const checks=coordinationRows(Number(ib)||0,Number(inn)||0,data.iz);
  const ratings=BREAKER_RATINGS.filter(a=>(!ib||a>=Number(ib))&&a<=data.iz);
  const rec=Number(ib)>0?(ratings.length?ratings.map(a=>`${a}AT`).join(' / '):'입력한 Ib와 케이블 Iz를 동시에 만족하는 표준 정격이 없습니다.'):'설계전류 입력 시 권장 정격을 표시합니다.';
  return `<div class="kec-result"><div class="metric-grid"><div class="metric"><span>기준 허용전류 Iz</span><strong>${num(data.base,1)} A</strong></div><div class="metric"><span>보정 후 허용전류 Iz</span><strong>${num(data.iz,1)} A</strong></div><div class="metric"><span>종합 보정계수</span><strong>${num(data.tempFactor*data.groupFactor,3)}</strong></div></div>
  <div class="table-wrap"><table class="report-table"><tbody><tr><th>선택 조건</th><td>${esc(label)} · ${esc(data.methodName)}</td></tr><tr><th>온도 보정</th><td>${esc(data.tempBasis)}</td></tr><tr><th>집합 보정</th><td>${num(data.groupFactor,2)}</td></tr><tr><th>권장 차단기 정격 범위</th><td>${esc(rec)}</td></tr>${checks.map(c=>`<tr><th>${c.label}</th><td><span class="badge ${c.ok?'ok':'danger'}">${c.ok?'조건 만족':'조건 불만족'}</span> ${c.detail}</td></tr>`).join('')}</tbody></table></div>
  <p class="basis">참고 전사 기준표를 이용해 KEC 과부하 보호협조의 기본조건 Ib ≤ In ≤ Iz를 비교했습니다. 차단기 I₂ ≤ 1.45Iz 조건은 차단기 종류·정격별 규약동작전류(I₂) 제조사 자료 확인이 필요하여 자동 합격 판정하지 않습니다. 정격차단용량(kA), 단락보호, 전압강하, 기동전류, 중성선 고조파 영향도 별도 검토 대상입니다.</p></div>`;
}

// ===== Individual material selection (v10.15.0) =====
const IND_CABLE_SIZES = [1.5,2.5,4,6,10,16,25,35,50,70,95,120,150,185,240,300,400,500,630];

function resetIndividualMaterialPage(){
  const list=$('materialPageList');
  if(list) list.classList.remove('hidden');
  qsa('.material-tool-panel').forEach(p=>p.classList.remove('active'));
  // Restore neutral defaults whenever the user leaves and re-enters this feature.
  if($('indBreakerType')) $('indBreakerType').value='MCCB';
  if($('indBreakerPole')) $('indBreakerPole').value='3P';
  if($('indBreakerAF')) $('indBreakerAF').value='30';
  if($('breakerCableType')) $('breakerCableType').selectedIndex=0;
  if($('breakerCableSq')) $('breakerCableSq').selectedIndex=0;
  if($('indBreakerLoad')) $('indBreakerLoad').value='';
  if($('indBreakerAT')) $('indBreakerAT').value='30';
  if($('indSensitivity')) $('indSensitivity').value='30';
  if($('indCableType')) $('indCableType').selectedIndex=0;
  if($('indCableSq')) $('indCableSq').selectedIndex=0;
  if($('cableType')) $('cableType').selectedIndex=0;
  if($('cableSq')) $('cableSq').selectedIndex=0;
  if($('tbAmp')) $('tbAmp').selectedIndex=0;
  if($('tbPole')) $('tbPole').value='4P';
  if($('conduitType')) $('conduitType').value='CD';
  if($('conduitSize')) $('conduitSize').selectedIndex=0;
  $('indSensitivityWrap')?.classList.add('hidden');
  if($('indBreakerAT')) syncIndividualBreakerAT();
  if($('indCableType')) populateIndividualCableSizes();
  if($('indBreakerResult')) $('indBreakerResult').innerHTML='';
  if($('indCableResult')) {$('indCableResult').innerHTML='';$('indCableResult').classList.add('hidden');}
  if($('cableResult')) {$('cableResult').innerHTML='';$('cableResult').classList.add('hidden');}
  if($('tbResult')) {$('tbResult').innerHTML='';$('tbResult').classList.add('hidden');}
  if($('conduitResult')) {$('conduitResult').innerHTML='';$('conduitResult').classList.add('hidden');}
}
function initIndividualMaterial(){
  const materialList=$('materialPageList');
  const materialRoot=$('materialIndividual');
  materialRoot?.addEventListener('click',e=>{const btn=e.target.closest('[data-material-tool]');if(!btn)return;e.preventDefault();materialList?.classList.add('hidden');qsa('.material-tool-panel').forEach(p=>p.classList.toggle('active',p.id==='material-tool-'+btn.dataset.materialTool));});
  qsa('.material-close-btn').forEach(btn=>btn.addEventListener('click',()=>{
    qsa('.material-tool-panel').forEach(p=>p.classList.remove('active'));
    materialList?.classList.remove('hidden');
    $('materialIndividual').scrollIntoView({behavior:'smooth',block:'start'});
  }));
  $('breakerCableType').innerHTML=CABLE_TYPE_OPTIONS.map(x=>`<option value="${x.value}">${x.label}</option>`).join('');
  const fillBreakerCableSizes=()=>{$('breakerCableSq').innerHTML=availableCableSizes($('breakerCableType').value).map(s=>`<option value="${s}">${s}SQ</option>`).join('');};
  fillBreakerCableSizes();
  $('breakerCableType').addEventListener('change',()=>{fillBreakerCableSizes();recommendIndividualBreakerRating();});
  $('breakerCableSq').addEventListener('change',recommendIndividualBreakerRating);

  $('indBreakerLoad').addEventListener('input',recommendIndividualBreakerRating);
  ['breakerKecMethod','breakerKecTemp','breakerKecGroup','breakerKecSoilFactor'].forEach(id=>$(id)?.addEventListener('change',recommendIndividualBreakerRating));


  $('indBreakerPole').addEventListener('change',showIndividualBreaker);
  $('indBreakerType').addEventListener('change',()=>{
    $('indSensitivityWrap').classList.toggle('hidden',$('indBreakerType').value!=='ELB');
    showIndividualBreaker();
  });
  ['indBreakerPole','indBreakerSensitivity'].forEach(id=>{if($(id)) $(id).addEventListener('change',showIndividualBreaker);});
  $('indSensitivity').addEventListener('change',showIndividualBreaker);
  $('indCableType').innerHTML=CABLE_TYPE_OPTIONS.map(x=>`<option value="${x.value}">${x.label}</option>`).join('');
  populateIndividualCableSizes();
  $('indCableType').addEventListener('change',()=>{populateIndividualCableSizes();showIndividualCable();});
  $('indCableSq').addEventListener('change',showIndividualCable);
  ['indCableMethod','indCableTemp','indCableGroup','indCableSoilFactor'].forEach(id=>$(id)?.addEventListener('change',showIndividualCable));
  $('indBreakerResult').innerHTML='<div class="basis">부하전류와 전선 굵기를 입력하면 차단기 정격을 검토합니다.</div>';
  showIndividualCable();
}

function syncIndividualBreakerAT(){
  const af=Number($('indBreakerAF').value);
  const allowed=BREAKER_RATINGS.filter(a=>a<=af);
  $('indBreakerAT').innerHTML=allowed.map(a=>`<option value="${a}">${a}AT</option>`).join('');
  if(!allowed.includes(Number($('indBreakerAT').value))) $('indBreakerAT').value=String(allowed[allowed.length-1]||30);
}


function recommendIndividualBreakerRating(){
 const load=Number($('indBreakerLoad').value), ct=$('breakerCableType').value, sq=Number($('breakerCableSq').value);
 if(!(load>0)){ $('indBreakerResult').innerHTML='<div class="basis">부하전류와 전선 굵기를 입력하세요.</div>'; return; }
 const amp=getKecAmpacity(ct,sq,$('breakerKecMethod')?.value||'B2',Number($('breakerKecTemp')?.value||30),Number($('breakerKecGroup')?.value||1),Number($('breakerKecSoilFactor')?.value||1),3);
 if(!amp.ok){ $('indBreakerResult').innerHTML=`<div class="basis">허용전류 자동 확인 불가: ${esc(amp.reason)}</div>`; return; }
 const iz=amp.iz, at=BREAKER_RATINGS.slice().sort((x,y)=>x-y).find(x=>x>=load && x<=iz);
 if(!at){ $('indBreakerResult').innerHTML=`<div class="basis"><strong>적정 정격 후보 없음</strong><br>Ib ${num(load,1)}A / Iz ${num(iz,1)}A. Ib ≤ In ≤ Iz를 만족하는 등록 정격이 없습니다. 전선 굵기 및 설계조건을 재검토하세요.</div>`; return; }
 $('indBreakerAT').value=String(at); showIndividualBreaker();
}
function showIndividualBreaker(){
 const load=Number($('indBreakerLoad').value), ct=$('breakerCableType').value, sq=Number($('breakerCableSq').value), amp=getKecAmpacity(ct,sq,$('breakerKecMethod')?.value||'B2',Number($('breakerKecTemp')?.value||30),Number($('breakerKecGroup')?.value||1),Number($('breakerKecSoilFactor')?.value||1),3);
 if(!(load>0)||!amp.ok) return;
 const at=Number($('indBreakerAT').value), iz=amp.iz, pole=$('indBreakerPole').value, type=$('indBreakerType').value;
 const family='LS ELECTRIC 제품 계열·AF·AT·극수·차단용량은 공식 제품 선정표 확인 필요';
 $('indBreakerResult').innerHTML=`<div class="card" id="indBreakerReport"><h4>LS ELECTRIC 차단기 선정 및 보호협조 검토</h4>
 <div class="metric-grid"><div class="metric"><span>추천 정격 In</span><strong>${at}AT</strong></div><div class="metric"><span>케이블 허용전류 Iz</span><strong>${num(iz,1)}A</strong></div></div>
 <table class="report-table"><tbody><tr><th>차단기 계열 참고</th><td>${family}</td></tr><tr><th>종류 / 극수</th><td>${type==='MCCB'?'배선용차단기':'누전차단기'} / ${pole}</td></tr><tr><th>부하전류 Ib</th><td>${num(load,1)}A</td></tr><tr><th>케이블</th><td>${esc(cableTypeInfo(ct).label)} ${sq}SQ</td></tr><tr><th>검토 조건</th><td>Ib ≤ In ≤ Iz : ${load<=at&&at<=iz?'기본 조건 충족':'조건 미충족'}</td></tr></tbody></table>
 <p class="basis">KEC 핸드북 부록 230-1 / KS C IEC 60364-5-52의 선택 공사방법·주위온도·집합 보정조건을 적용한 3개 부하도체 기준입니다. I₂ ≤ 1.45Iz, 단락보호, 차단용량, 전압강하, 기동전류 및 실제 LS 제품 형번은 별도 검토해야 합니다. 본 결과의 In은 표준 정격 후보이며 제조사 형번을 확정하지 않습니다.</p></div>`;
}
function availableCableSizes(type){
  return IND_CABLE_SIZES.filter(sq=>cableAmpacity(sq,type).ok);
}
function populateIndividualCableSizes(){
  const type=$('indCableType').value, sizes=availableCableSizes(type);
  $('indCableSq').innerHTML=sizes.map(sq=>`<option value="${sq}">${sq}SQ</option>`).join('');
}
function showIndividualCable(){
  const sq=Number($('indCableSq').value),type=$('indCableType').value;
  const info=cableTypeInfo(type),data=getKecAmpacity(type,sq,$('indCableMethod')?.value||'B2',Number($('indCableTemp')?.value||30),Number($('indCableGroup')?.value||1),Number($('indCableSoilFactor')?.value||1),3);
  if(!data.ok){
    $('indCableResult').innerHTML=`<div class="card"><h4>${esc(info.label)} · ${sq}SQ</h4><div class="basis"><strong>자동 허용전류 표시 불가</strong><br>${esc(data.reason)}<br><br>제품 제조사 카탈로그 또는 해당 케이블의 KS/KEC 적용 허용전류표를 확인하세요.</div><p class="small">케이블 종류에 따라 도체 온도, 절연체, 심수, 유연도체 여부 및 사용 장소가 달라 동일한 B2 값을 일괄 적용할 수 없습니다.</p></div>`;
  }else{
    $('indCableResult').innerHTML=`<div class="card" id="indCableReport"><h4>케이블 허용전류 확인 결과</h4>
      <div class="metric-grid"><div class="metric"><span>케이블 종류</span><strong>${esc(info.label)}</strong></div><div class="metric"><span>케이블 굵기</span><strong>${sq} SQ</strong></div><div class="metric"><span>기준 허용전류 Iz</span><strong>${num(data.iz,1)} A</strong></div></div>
      <table class="report-table"><tbody><tr><th>절연체 기준</th><td>${data.insulation}</td></tr><tr><th>공사방법</th><td>${esc(data.methodName)}</td></tr><tr><th>기준조건</th><td>구리도체 · XLPE 90℃ · 3개 부하도체 · 입력 온도 및 집합 보정 적용</td></tr><tr><th>보정계수</th><td>온도 ${num(data.tempFactor,3)} × 집합 ${num(data.groupFactor,3)}</td></tr><tr><th>제품 참고</th><td>${esc(info.note)}</td></tr></tbody></table>
      <p class="basis">KEC 핸드북 부록 230-1 / KS C IEC 60364-5-52 기준표에서 선택한 공사방법과 보정조건을 적용했습니다. 실제 포설·심수·단자 허용온도 및 현장 조건을 확인하고, 미지원 조합은 자동 산정하지 않습니다.</p>
      <div class="actions"><button class="secondary" type="button" onclick="copyElementText('indCableReport')">결과 복사</button></div></div>`;
  }
  $('indCableResult').classList.remove('hidden');
}


// ===== Accessories =====
function initConduit(){ $('conduitType').addEventListener('change',()=>{renderConduitSizes();recommendConduit();}); $('conduitSize').addEventListener('change',recommendConduit); renderConduitSizes(); recommendConduit(); }
function renderConduitSizes(){const t=$('conduitType').value; $('conduitSize').innerHTML=CONDUIT_ACCESSORIES[t].sizes.map(s=>`<option value="${s}">${t}${s}</option>`).join('');}
function recommendConduit(){const t=$('conduitType').value, s=$('conduitSize').value, f=CONDUIT_ACCESSORIES[t].fittings(s); $('conduitResult').innerHTML=`<div class="card"><h3>${t}${s} 부속</h3><div class="actions"><button class="secondary" onclick="copyElementText('conduitResult')">결과 복사</button></div><table class="report-table"><tbody><tr><th>커넥터</th><td>${f.connector}</td></tr><tr><th>인서트/부싱</th><td>${f.insert}</td></tr><tr><th>새들</th><td>${f.saddle}</td></tr><tr><th>홀커터</th><td>${HOLE_CUTTERS[s]}</td></tr></tbody></table><div class="basis">전선관과 부속의 호환 규격 참고입니다. 실제 관내 전선 점유율·굴곡·인장 조건은 KEC 배선설비 요건과 현장 조건으로 별도 확인하세요.</div></div>`; $('conduitResult').classList.remove('hidden');}
function initCable(){ $('cableSq').innerHTML=CABLE_ACCESSORY_DB.map(c=>`<option value="${c.sq}">${c.sq}SQ</option>`).join(''); $('cableType').addEventListener('change',recommendCable); $('cableSq').addEventListener('change',recommendCable); recommendCable(); }
function recommendCable(){const sq=Number($('cableSq').value), d=CABLE_ACCESSORY_DB.find(c=>c.sq===sq), info=CABLE_TYPE_INFO[$('cableType').value]; $('cableResult').innerHTML=`<div class="card"><h3>결과</h3><div class="actions"><button class="secondary" onclick="copyElementText('cableResult')">결과 복사</button></div><table class="report-table"><tbody><tr><th>케이블</th><td>${info.label} × ${sq}SQ</td></tr><tr><th>압착단자</th><td>${terminalRecommendation(sq)}</td></tr><tr><th>비고</th><td>${info.note}</td></tr></tbody></table><div class="basis">압착단자의 실제 치수·볼트 구멍·압착 다이스는 제조사 카탈로그 및 접속 기기 단자 규격으로 확인합니다. SQ 표기만으로 호환을 확정하지 마세요.</div></div>`; $('cableResult').classList.remove('hidden');}
function initTerminalBlock(){
  $('tbAmp').innerHTML=TERMINAL_BLOCK_DB.map(t=>`<option value="${t.amp}">${t.amp}A 단자대</option>`).join('');
  $('tbAmp').addEventListener('change', renderTerminalBlockInfo);
  $('tbPole').addEventListener('change', renderTerminalBlockInfo);
  renderTerminalBlockInfo();
}
function terminalBlockCableOptions(block){
  if(!block) return [];
  return CABLE_ACCESSORY_DB.map(c=>Number(c.sq)).filter(sq=>sq>=Number(block.minSq)&&sq<=Number(block.maxSq));
}
function renderTerminalBlockInfo(){
  const amp=Number($('tbAmp').value), pole=$('tbPole').value, b=TERMINAL_BLOCK_DB.find(x=>x.amp===amp);
  if(!b) return;
  const cables=terminalBlockCableOptions(b);
  const hint=$('tbRangeHint');
  if(hint) hint.textContent=`${amp}A ${pole} 적용 가능 케이블: ${cables.map(sq=>sq+'SQ').join(' / ')}`;
  const rows=cables.map(sq=>{
    const lug=compressionLugBySq(sq);
    return `<tr><td>${sq}SQ</td><td>${lug.lug}</td><td>${lug.bolts.join(' / ')}</td></tr>`;
  }).join('');
  $('tbResult').innerHTML=`<div class="card"><h3>결과</h3><div class="actions"><button class="secondary" onclick="copyElementText('tbResult')">결과 복사</button></div><table class="report-table"><tbody><tr><th>단자대</th><td>${amp}A ${pole}</td></tr><tr><th>적용 가능 케이블</th><td>${cables.map(sq=>sq+'SQ').join(' / ')}</td></tr></tbody></table><h4>적용 가능 케이블별 압착단자 참고</h4><div class="table-wrap"><table class="report-table"><thead><tr><th>케이블 굵기</th><th>압착단자</th><th>볼트 규격</th></tr></thead><tbody>${rows}</tbody></table></div><div class="basis">단자대의 전류 정격·접속 가능한 도체 단면적·극수는 해당 제조사 제품 사양입니다. 이 화면의 표는 제품 DB의 후보이며 KEC만으로 단자대 형번을 확정하지 않습니다.</div></div>`;
  $('tbResult').classList.remove('hidden');
}

// ===== Saving =====
function initSaving(){
  $('saveTariff').innerHTML=getTariffs().map(t=>`<option value="${t.id}">${t.label}</option>`).join(''); $('saveTariff').value='industrial_b_highA_1';
  renderTimeSelectors();
  $('sameKw').addEventListener('change', syncSameInputs); $('sameCount').addEventListener('change', syncSameInputs); $('sameRunMin').addEventListener('change', syncSameInputs);
  ['periodStart','periodEnd'].forEach(id=>$(id)?.addEventListener('change',()=>syncCalendarRange(true)));
  ['oldKw','oldCount','oldRunMin','newKw','newCount','newRunMin','motorRated','motorUnit','motorEfficiency','oldLoadFactor','newLoadFactor','loadMode','inverterEnabled','oldHz','newHz','loadCurve'].forEach(id=>$(id)?.addEventListener('input', updateLoadCalculation));
  ['loadMode','motorUnit','inverterEnabled'].forEach(id=>$(id)?.addEventListener('change', updateLoadCalculation)); $('loadCurve')?.addEventListener('change',()=>{ $('loadCurveVerified').checked=false; updateLoadCalculation(); });
  ['weekdayDays','saturdayDays','holidayDays'].forEach(id=>$(id)?.addEventListener('input', updateDayTypeHint));
  $('addEquip').addEventListener('click', addEquipment);
  $('clearEquipInput').addEventListener('click', clearEquipmentInput);
  $('savingArchiveToggle')?.addEventListener('click', toggleSavingArchivePanel);
  $('savingArchiveClose')?.addEventListener('click', closeSavingArchivePanel);
  $('savingArchiveBackdrop')?.addEventListener('click', closeSavingArchivePanel);
  $('refreshSavingView')?.addEventListener('click', refreshSavingView);
  syncSameInputs(); syncCalendarRange(true);
  $('savingPrev').addEventListener('click', ()=>setSavingStep(savingStep-1));
  $('savingNext').addEventListener('click', ()=>{if(validateSavingStep(savingStep)) setSavingStep(savingStep+1);});
  setSavingStep(1);
  // Archive contents are read and rendered only when the user expands the archive.
}
let savingStep=1;
let editingEquipmentIndex=null;
const BASE_MOTOR_HZ=60;
// Published fixed-date calendar entries for 2026-2027. Temporary holidays and irregular election days are not guessed.
const OFFICIAL_HOLIDAYS={
 '2026':['2026-01-01','2026-02-16','2026-02-17','2026-02-18','2026-03-01','2026-03-02','2026-05-05','2026-05-24','2026-05-25','2026-06-06','2026-08-15','2026-08-17','2026-09-24','2026-09-25','2026-09-26','2026-10-03','2026-10-05','2026-10-09','2026-12-25'],
 '2027':['2027-01-01','2027-02-06','2027-02-07','2027-02-08','2027-02-09','2027-03-01','2027-05-01','2027-05-03','2027-05-05','2027-05-13','2027-07-17','2027-07-19','2027-08-15','2027-08-16','2027-09-14','2027-09-15','2027-09-16','2027-10-03','2027-10-04','2027-10-09','2027-10-11','2027-12-25','2027-12-27']
};
let calendarBaseCounts={weekday:0,saturday:0,holiday:0,total:0,bySeason:{}};
const savingStepInfo=[
  ['01. 설비 기본정보','분석할 설비와 적용할 계약종별을 입력해 주세요.'],
  ['02. 기존 운전 조건','개선 전 부하·대수·가동시간을 입력하세요.'],
  ['03. 변경 운전 조건','개선 후 부하·대수·가동시간을 입력하세요. 변경하지 않는 항목은 변경 없음을 선택하세요.'],
  ['04. 산정기간 및 실제 운전일수','날짜 범위에서 달력 일수를 자동 집계하고 설비의 실제 운전일수로 조정하세요.'],
  ['05. 기존 가동시간','개선 전 실제 가동 시간대를 입력하세요.'],
  ['06. 변경 가동시간','개선 후 실제 가동 시간대를 입력하세요.'],
  ['07. 입력 확인 및 설비 등록','입력값을 확인하고 설비를 등록한 뒤 절감 결과를 산출하세요.']
];
function setSavingStep(step){
  savingStep=Math.max(1,Math.min(7,step));
  document.querySelectorAll('[data-saving-step]').forEach(el=>el.classList.toggle('active',Number(el.dataset.savingStep)===savingStep));
  $('savingStepTitle').textContent=savingStepInfo[savingStep-1][0];
  $('savingStepHelp').textContent=savingStepInfo[savingStep-1][1];
  $('savingStepCount').textContent=`${savingStep} / 7 단계`;
  [...$('savingProgress').children].forEach((el,i)=>{el.classList.toggle('active',i<savingStep);el.classList.toggle('current',i===savingStep-1)});
  $('savingPrev').disabled=savingStep===1;
  $('savingNext').classList.toggle('hidden',savingStep===7);
  $('savingNext').textContent=savingStep===6?'입력 내용 확인':'다음 단계';
  if(savingStep===5) renderTimeSelectors('old');
  if(savingStep===6) renderTimeSelectors('new');
  if(savingStep===7) renderSavingInputReview();
}
function validateSavingStep(step){
  if(step===1){if(!$('saveTariff').value) return alert('계약종별을 선택하세요.'),false; return true;}
  if(step===2){updateLoadCalculation(); if(!(Number($('oldKw').value)>0)) return alert('기존 부하전력을 확인하세요. 모터 입력은 정격용량·효율·부하율을 확인하세요.'),false; if(!(Number($('oldCount').value)>0)) return alert('기존 대수를 입력하세요.'),false; if($('loadMode').value==='motor' && (!(Number($('motorRated').value)>0)||!(Number($('motorEfficiency').value)>0)||Number($('motorEfficiency').value)>100||!(Number($('oldLoadFactor').value)>0)||Number($('oldLoadFactor').value)>150)) return alert('모터 정격용량·효율·기존 부하율을 확인하세요.'),false; if($('inverterEnabled').checked&&(!(Number($('oldHz').value)>0)||!$('loadCurveVerified').checked)) return alert('제조사 자료 또는 현장 실측으로 실제 부하 특성을 확인한 뒤 체크해야 합니다.'),false; return true;}
  if(step===3){syncSameInputs(); updateLoadCalculation(); if(!(Number($('newKw').value)>0)) return alert('변경 부하전력을 확인하세요.'),false; if(!$('sameCount').checked&&!(Number($('newCount').value)>0)) return alert('변경 대수를 입력하거나 변경 없음을 선택하세요.'),false; if($('inverterEnabled').checked && (!(Number($('oldHz').value)>0)||!(Number($('newHz').value)>0))) return alert('기존·변경 운전 주파수를 확인하세요.'),false; if($('loadMode').value==='motor' && !$('inverterEnabled').checked && (!(Number($('newLoadFactor').value)>0)||Number($('newLoadFactor').value)>150)) return alert('변경 부하율을 입력하세요.'),false; return true;}
  if(step===4){const start=$('periodStart').value,end=$('periodEnd').value;if(!start||!end||start>end)return alert('산정 시작일과 종료일을 올바르게 입력하세요.'),false;const vals=['weekdayDays','saturdayDays','holidayDays'].map(id=>Number($(id).value));if(vals.some(v=>!Number.isInteger(v)||v<0))return alert('실제 운전일수는 0 이상의 정수로 입력하세요.'),false;if(vals[0]>calendarBaseCounts.weekday||vals[1]>calendarBaseCounts.saturday||vals[2]>calendarBaseCounts.holiday)return alert('실제 운전일수는 선택한 기간의 달력상 해당 일수를 초과할 수 없습니다.'),false;return true;}
  return true;
}
function reviewTimeText(key){
  const ranges=timeRanges[key]||[];
  if(!ranges.length) return '미선택 · 24시간 운전 적용';
  return ranges.map(rangeLabel).join(' / ');
}
function reviewPanel(title, load, count, run, extraClass=''){
  return `<section class="saving-review-panel ${extraClass}"><h4>${title}</h4><div class="saving-review-metric"><span>부하 용량</span><strong>${esc(String(load))}kW</strong></div><div class="saving-review-metric"><span>운전 대수</span><strong>${esc(String(count))}대</strong></div><div class="saving-review-metric"><span>시간당 가동</span><strong>${esc(String(run))}분 / 시간</strong></div></section>`;
}
function renderSavingInputReview(){
  syncSameInputs(); syncSameTimes();
  const name=$('eqName').value.trim()||'설비';
  const oldKw=$('oldKw').value||'0', oldCount=$('oldCount').value||'1', oldRun=$('oldRunMin').value||'0';
  const newKw=$('newKw').value;
  const newCount=$('sameCount').checked?oldCount:$('newCount').value;
  const newRun=$('sameRunMin').checked?oldRun:$('newRunMin').value;
  const newNonWinter=$('sameTimeNonWinter').checked?'기존과 동일':reviewTimeText('newNonWinter');
  const newWinter=$('sameTimeWinter').checked?'기존과 동일':reviewTimeText('newWinter');
  const period=`${$('periodStart').value} ~ ${$('periodEnd').value}`;
  $('savingInputReview').innerHTML=`
    <div class="saving-review-identity"><span>01. 기본정보 · 설비명</span><strong>${esc(name)}</strong><span>계약종별</span><strong>${esc($('saveTariff').selectedOptions[0]?.textContent||'-')}</strong></div>
    <div class="saving-review-columns">
      ${reviewPanel('02. 기존 운전 조건',oldKw,oldCount,oldRun,'saving-review-old')}
      ${reviewPanel('03. 변경 운전 조건',newKw,newCount,newRun,'saving-review-new')}
    </div>
    <section class="saving-review-times"><h4>04. 계절별 가동시간 비교</h4>
      <div class="saving-review-time-head"><span>계절</span><span>기존 가동시간</span><span>변경 가동시간</span></div>
      <div class="saving-review-time-row"><b>봄·가을·여름</b><span>${esc(reviewTimeText('oldNonWinter'))}</span><span>${esc(newNonWinter)}</span></div>
      <div class="saving-review-time-row"><b>겨울</b><span>${esc(reviewTimeText('oldWinter'))}</span><span>${esc(newWinter)}</span></div>
    </section>
    <div class="saving-review-foot"><div><span>05. 산정기간</span><strong>${esc(period)}</strong></div><div><span>운전일 구분</span><strong>평일 ${$('weekdayDays').value}일 · 토요일 ${$('saturdayDays').value}일 · 일요일/공휴일 ${$('holidayDays').value}일</strong></div><div><span>부하 산정</span><strong>${$('loadMode').value==='motor'?'모터 정격용량 기반':'직접 입력'}${$('inverterEnabled').checked?` · 인버터 ${$('oldHz').value}→${$('newHz').value}Hz`:''}</strong></div></div>`;
}

function parseLocalDate(value){if(!value)return null;const [y,m,d]=value.split('-').map(Number);return new Date(y,m-1,d,12,0,0);}
function dateKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function isKnownPublicHoliday(d){const y=String(d.getFullYear());return (OFFICIAL_HOLIDAYS[y]||[]).includes(dateKey(d));}
function buildCalendarBase(startValue,endValue){
 const out={weekday:0,saturday:0,holiday:0,total:0,bySeason:{summer:{weekday:0,saturday:0,holiday:0,discountSaturday:0,discountHoliday:0},springAutumn:{weekday:0,saturday:0,holiday:0,discountSaturday:0,discountHoliday:0},winter:{weekday:0,saturday:0,holiday:0,discountSaturday:0,discountHoliday:0}}};
 const start=parseLocalDate(startValue),end=parseLocalDate(endValue);if(!start||!end||start>end)return out;
 for(let d=new Date(start);d<=end;d.setDate(d.getDate()+1)){
  const key=dateKey(d),dow=d.getDay(),season=seasonOfDate(d),isHoliday=dow===0||isKnownPublicHoliday(d),type=isHoliday?'holiday':dow===6?'saturday':'weekday';
  out[type]++;out.total++;out.bySeason[season][type]++;
  const eligible=season==='springAutumn' && (type==='saturday'||type==='holiday') && key>='2026-04-15' && key<='2030-12-31';
  if(eligible){if(type==='saturday')out.bySeason[season].discountSaturday++;else out.bySeason[season].discountHoliday++;}
 }
 return out;
}
function syncCalendarRange(resetCounts=false){
 const start=$('periodStart')?.value,end=$('periodEnd')?.value;if(!start||!end||start>end){calendarBaseCounts={weekday:0,saturday:0,holiday:0,total:0,bySeason:{}};updateDayTypeHint();return;}
 calendarBaseCounts=buildCalendarBase(start,end);
 $('eqAllYear').checked=false;$('eqCalcDays').value=calendarBaseCounts.total;
 if(resetCounts){$('weekdayDays').value=calendarBaseCounts.weekday;$('saturdayDays').value=calendarBaseCounts.saturday;$('holidayDays').value=calendarBaseCounts.holiday;}
 updateDayTypeHint();
}
function buildCalendarSeasonMix(item){
 const base=buildCalendarBase(item.dateStart||$('periodStart')?.value,item.dateEnd||$('periodEnd')?.value);
 const requested={weekday:Number(item.weekdayDays)||0,saturday:Number(item.saturdayDays)||0,holiday:Number(item.holidayDays)||0};
 const ratios={weekday:base.weekday?Math.min(1,requested.weekday/base.weekday):0,saturday:base.saturday?Math.min(1,requested.saturday/base.saturday):0,holiday:base.holiday?Math.min(1,requested.holiday/base.holiday):0};
 const result={};Object.entries(base.bySeason).forEach(([season,v])=>{result[season]={weekday:v.weekday*ratios.weekday,saturday:v.saturday*ratios.saturday,holiday:v.holiday*ratios.holiday,discountSaturday:v.discountSaturday*ratios.saturday,discountHoliday:v.discountHoliday*ratios.holiday};});return result;
}
function updateDayTypeHint(){
 const total=['weekdayDays','saturdayDays','holidayDays'].reduce((a,id)=>a+Math.max(0,Math.floor(Number($(id)?.value)||0)),0);
 const hint=$('dayTypeHint');if(hint){const unknownYears=[];for(let y=parseInt(($('periodStart')?.value||'').slice(0,4),10);y<=parseInt(($('periodEnd')?.value||'').slice(0,4),10);y++){if(!OFFICIAL_HOLIDAYS[String(y)])unknownYears.push(y);}hint.textContent=`실제 운전일 합계 ${total}일 / 산정기간 달력일 ${calendarBaseCounts.total}일. 평일·토요일·일요일/공휴일 자동 집계값을 설비의 정비·비가동일에 맞춰 줄일 수 있습니다.${unknownYears.length?` ${unknownYears.join(', ')}년 공휴일 데이터는 아직 내장되지 않아 해당 연도는 달력상 주말 자동 집계 후 공휴일 수를 확인해 조정하세요.`:''} 정부가 수시 지정하는 임시공휴일은 자동 추정하지 않습니다.`;}
 const summary=$('calendarSummary');if(summary)summary.textContent=`달력 집계: 전체 ${calendarBaseCounts.total}일 · 평일 ${calendarBaseCounts.weekday}일 · 토요일 ${calendarBaseCounts.saturday}일 · 일요일/확인된 공휴일 ${calendarBaseCounts.holiday}일`;
}
function syncDayTypeDefaults(){syncCalendarRange(true);}
function updateLoadCalculation(){
  if(!$('loadMode')||!$('oldKw')) return;
  const mode=$('loadMode').value, inverter=$('inverterEnabled').checked;
  if(inverter){$('sameKw').checked=true; $('sameKw').disabled=true;} else $('sameKw').disabled=false;
  const sameKwLabel=$('sameKw').parentElement; if(sameKwLabel?.lastChild) sameKwLabel.lastChild.textContent=inverter?' 인버터 자동 산정':' 변경 없음';
  $('motorInputFields').classList.toggle('hidden',mode!=='motor');
  $('oldKwWrap').classList.toggle('hidden',mode==='motor');
  $('motorNewLoadFields').classList.toggle('hidden',mode!=='motor'||inverter||$('sameKw').checked);
  $('newKwWrap').classList.toggle('hidden',mode==='direct' && $('sameKw').checked && !inverter);
  $('inverterFields').classList.toggle('hidden',!inverter); $('newInverterFrequency')?.classList.toggle('hidden',!inverter);
  const oldKw=$('oldKw'), newKw=$('newKw');
  const rated=Number($('motorRated').value)||0;
  const ratedKw=$('motorUnit').value==='HP'?rated*0.746:rated;
  const eff=Math.max(1,Number($('motorEfficiency').value)||90)/100;
  const oldFactor=Math.max(0,Number($('oldLoadFactor').value)||0)/100;
  const newFactor=($('sameKw').checked?oldFactor:Math.max(0,Number($('newLoadFactor').value)||0)/100);
  const baseHz=BASE_MOTOR_HZ, oldHz=Math.max(0.1,Number($('oldHz').value)||60), newHz=Math.max(0.1,Number($('newHz').value)||60), exponent=Number($('loadCurve').value)||0;
  if(mode==='motor') oldKw.value=(ratedKw*oldFactor/eff*(inverter?Math.pow(oldHz/baseHz,exponent):1)).toFixed(3);
  const oldValue=Number(oldKw.value)||0;
  if(inverter){
    newKw.value=(mode==='motor' ? ratedKw*newFactor/eff*Math.pow(newHz/baseHz,exponent) : oldValue*Math.pow(newHz/oldHz,exponent)).toFixed(3);
    newKw.readOnly=true;
    $('newKwWrap').classList.remove('hidden');
    $('inverterCalcHint').textContent=`주파수 ${oldHz}Hz → ${newHz}Hz · 동력비 ${(Math.pow(newHz/oldHz,exponent)*100).toFixed(1)}% · 변경 부하 ${newKw.value}kW (근사 계산)`;
  }else{
    if(mode==='motor') newKw.value=(ratedKw*newFactor/eff).toFixed(3);
    else if($('sameKw').checked) newKw.value=oldKw.value;
    newKw.readOnly=mode==='motor';
    $('inverterCalcHint').textContent='인버터를 선택하지 않았습니다. 주파수에 따른 자동 부하 계산은 적용하지 않습니다.';
  }
  if(mode==='motor') $('oldPowerCalcHint').textContent=`모터 입력전력 근사(효율은 입력값 적용, 실제 효율은 부하율에 따라 변동): 정격출력 ${ratedKw.toFixed(3)}kW × 부하율 ${Number($('oldLoadFactor').value)||0}% ÷ 효율 ${Number($('motorEfficiency').value)||0}%${inverter?` × (${oldHz}/${baseHz})^${exponent}`:''} = ${oldKw.value}kW`;
  else $('oldPowerCalcHint').textContent='직접 입력한 부하전력을 기준으로 계산합니다. 가능하면 전력계 실측 유효전력(kW)을 입력하세요.';
  updateDayTypeHint();
}
function syncSameInputs(){
  if($('sameKw').checked && $('loadMode').value==='direct' && !$('inverterEnabled').checked) $('newKw').value=$('oldKw').value;
  if($('sameKw').checked && $('loadMode').value==='motor') $('newLoadFactor').value=$('oldLoadFactor').value;
  if($('sameCount').checked){$('newCount').value=$('oldCount').value; $('newCountWrap').classList.add('hidden');} else {$('newCountWrap').classList.remove('hidden');}
  if($('sameRunMin').checked){$('newRunMin').value=$('oldRunMin').value; $('newRunMinWrap').classList.add('hidden');} else {$('newRunMinWrap').classList.remove('hidden');}
  updateLoadCalculation();
}

function syncPeriodMode(){
  const allYear = $('eqAllYear')?.checked;
  $('eqPeriodCustom')?.classList.toggle('hidden', !!allYear);
  syncDayTypeDefaults();
}
function renderTimeSelectors(group='all'){
  const defs=[
    ['oldNonWinter','기존 가동시간 (봄·가을철·여름철 / 3월~10월)',false,'old'],
    ['newNonWinter','변경 가동시간 (봄·가을철·여름철 / 3월~10월)',true,'new'],
    ['oldWinter','기존 가동시간 (겨울철 / 11월~2월)',false,'old'],
    ['newWinter','변경 가동시간 (겨울철 / 11월~2월)',true,'new']
  ];
  defs.forEach(([key])=>{ if(!timeRanges[key]) timeRanges[key]=[]; });
  ['old','new'].filter(g=>group==='all'||group===g).forEach(g=>{
    const target=$(g==='old'?'timeSelectorsOld':'timeSelectorsNew');
    const chosen=defs.filter(d=>d[3]===g);
    target.innerHTML=chosen.map(([key,title,isNew])=>timeCardHtml(key,title,isNew)).join('');
    chosen.forEach(([key])=>renderRangeList(key));
  });
  if($('sameTimeNonWinter')) $('sameTimeNonWinter').checked=sameTimeSelections.nonWinter;
  if($('sameTimeWinter')) $('sameTimeWinter').checked=sameTimeSelections.winter;
  $('sameTimeNonWinter')?.addEventListener('change', syncSameTimes);
  $('sameTimeWinter')?.addEventListener('change', syncSameTimes);
  syncSameTimes();
}
function hourOptions(selected){return Array.from({length:25},(_,h)=>`<option value="${h}" ${h===selected?'selected':''}>${String(h).padStart(2,'0')}:00</option>`).join('')}
function timeCardHtml(key,title,isNew){return `<div class="time-card"><h4>${title}${isNew?` <span class="same-inline"><input id="${key==='newNonWinter'?'sameTimeNonWinter':'sameTimeWinter'}" type="checkbox" checked /> 변경 없음</span>`:''}</h4><div id="body_${key}"><div class="range-row"><label>시작<select id="start_${key}">${hourOptions(0)}</select></label><label>종료<select id="end_${key}">${hourOptions(24)}</select></label><button type="button" class="mini" onclick="addTimeRange('${key}')">구간 추가</button></div><div class="time-tools"><button type="button" class="mini" onclick="selectAllHours('${key}')">24시간</button><button type="button" class="mini" onclick="presetHours('${key}',8,18)">주간 08~18시</button><button type="button" class="mini" onclick="presetHours('${key}',0,8)">야간 00~08시</button><button type="button" class="mini" onclick="clearHours('${key}')">선택 초기화</button></div><div id="ranges_${key}" class="range-list"></div><p class="small">예: 05:00~07:00</p></div></div>`}
function selectedHoursRaw(key){return (timeRanges[key]||[]).flatMap(r=>Array.from({length:r.end-r.start},(_,i)=>r.start+i)).filter((v,i,a)=>a.indexOf(v)===i).sort((a,b)=>a-b)}
function selectedHours(key){const v=selectedHoursRaw(key); return v.length ? v : Array.from({length:24},(_,i)=>i)}
function addTimeRange(key){const start=Number($('start_'+key).value), end=Number($('end_'+key).value); if(end<=start) return alert('종료시간은 시작시간보다 커야 합니다.'); if(start<0||end>24) return alert('시간 범위를 확인하세요.'); timeRanges[key].push({start,end}); mergeRanges(key); renderRangeList(key); syncSameTimes(false)}
function mergeRanges(key){const arr=(timeRanges[key]||[]).sort((a,b)=>a.start-b.start); const out=[]; arr.forEach(r=>{const last=out[out.length-1]; if(last&&r.start<=last.end) last.end=Math.max(last.end,r.end); else out.push({...r});}); timeRanges[key]=out;}
function rangeLabel(r){return `${String(r.start).padStart(2,'0')}:00~${String(r.end).padStart(2,'0')}:00`}
function renderRangeList(key){const el=$('ranges_'+key); if(!el) return; const arr=timeRanges[key]||[]; el.innerHTML=arr.length ? arr.map((r,i)=>`<span class="range-chip">${rangeLabel(r)} <button type="button" onclick="removeTimeRange('${key}',${i})">×</button></span>`).join('') : '<span class="small">가동시간을 선택하거나 24시간 선택을 눌러주세요. </span>'}
function removeTimeRange(key,i){timeRanges[key].splice(i,1); renderRangeList(key); syncSameTimes(false)}
function selectAllHours(key){timeRanges[key]=[{start:0,end:24}]; renderRangeList(key); syncSameTimes();}
function presetHours(key,start,end){timeRanges[key]=[{start,end}]; renderRangeList(key); syncSameTimes(false);}
function clearHours(key){timeRanges[key]=[]; renderRangeList(key); syncSameTimes();}
function syncSameTimes(){
  if($('sameTimeNonWinter')) sameTimeSelections.nonWinter=$('sameTimeNonWinter').checked;
  if($('sameTimeWinter')) sameTimeSelections.winter=$('sameTimeWinter').checked;
  if(sameTimeSelections.nonWinter){timeRanges.newNonWinter=(timeRanges.oldNonWinter||[]).map(r=>({...r})); renderRangeList('newNonWinter'); $('body_newNonWinter')?.classList.add('hidden')} else {$('body_newNonWinter')?.classList.remove('hidden')}
  if(sameTimeSelections.winter){timeRanges.newWinter=(timeRanges.oldWinter||[]).map(r=>({...r})); renderRangeList('newWinter'); $('body_newWinter')?.classList.add('hidden')} else {$('body_newWinter')?.classList.remove('hidden')}
}

function addEquipment(){
  syncSameInputs(); syncSameTimes();
  const item={
    name:$('eqName').value.trim()||'설비', loadCurveVerified:!!$('loadCurveVerified').checked,
    loadMode:$('loadMode').value, motorRated:Number($('motorRated').value)||0, motorUnit:$('motorUnit').value, motorEfficiency:Number($('motorEfficiency').value)||90, oldLoadFactor:Number($('oldLoadFactor').value)||100, newLoadFactor:Number($('newLoadFactor').value)||100,
    inverterEnabled:$('inverterEnabled').checked, baseHz:BASE_MOTOR_HZ, oldHz:Number($('oldHz').value)||60, newHz:Number($('newHz').value)||60, loadCurve:Number($('loadCurve').value)||0,
    oldKw:Number($('oldKw').value), newKw:Number($('newKw').value),
    weekdayDays:Number($('weekdayDays').value)||0, saturdayDays:Number($('saturdayDays').value)||0, holidayDays:Number($('holidayDays').value)||0,
    oldCount:Number($('oldCount').value), newCount:Number($('newCount').value),
    oldRunMin:Math.min(60,Math.max(0,Number($('oldRunMin').value)||0)), newRunMin:Math.min(60,Math.max(0,Number($('newRunMin').value)||0)),
    oldNonWinter:selectedHoursRaw('oldNonWinter'), newNonWinter:selectedHoursRaw('newNonWinter'), oldWinter:selectedHoursRaw('oldWinter'), newWinter:selectedHoursRaw('newWinter'),
    allYear:false, calcDays:Math.max(1,Math.floor(Number($('eqCalcDays').value)||365)), season:'springSummerAutumn', dateStart:$('periodStart').value, dateEnd:$('periodEnd').value, calendarSeasonMix:buildCalendarSeasonMix({dateStart:$('periodStart').value,dateEnd:$('periodEnd').value,weekdayDays:Number($('weekdayDays').value),saturdayDays:Number($('saturdayDays').value),holidayDays:Number($('holidayDays').value)})
  };
  if(!item.oldKw||item.oldKw<=0) return alert('기존 부하를 입력하세요.');
  if(!item.newKw||item.newKw<=0) return alert('변경 부하를 입력하세요.');
  if(!item.oldCount||item.oldCount<=0||!item.newCount||item.newCount<=0) return alert('대수를 입력하세요.');
  if(editingEquipmentIndex!==null){equipmentItems[editingEquipmentIndex]=item; editingEquipmentIndex=null;}else{equipmentItems.push(item);}
  clearEquipmentInput({preserveTariff:true});
  $('savingWizard').classList.add('hidden');
  renderSavingReport();
  $('savingResult').scrollIntoView({behavior:'smooth',block:'start'});
}
function clearEquipmentInput(options={}){ const selectedTariff=$('saveTariff').value; $('eqName').value=''; $('loadCurveVerified').checked=false; $('oldKw').value=''; $('newKw').value=''; $('oldCount').value='1'; $('newCount').value='1'; $('oldRunMin').value='60'; $('newRunMin').value='60'; $('sameKw').checked=true; $('sameCount').checked=true; $('sameRunMin').checked=true; $('loadMode').value='direct'; $('motorRated').value='5.5'; $('motorUnit').value='kW'; $('motorEfficiency').value='90'; $('oldLoadFactor').value='100'; $('newLoadFactor').value='100'; $('inverterEnabled').checked=false; $('oldHz').value='60'; $('newHz').value='45'; $('loadCurve').value='3'; $('sameTimeNonWinter').checked=true; $('sameTimeWinter').checked=true; sameTimeSelections.nonWinter=true; sameTimeSelections.winter=true; $('periodStart').value='2026-01-01'; $('periodEnd').value='2026-12-31'; syncCalendarRange(true); ['oldNonWinter','newNonWinter','oldWinter','newWinter'].forEach(k=>timeRanges[k]=[]); renderTimeSelectors(); syncSameInputs(); syncPeriodMode(); updateLoadCalculation(); if(options.preserveTariff) $('saveTariff').value=selectedTariff; }
function renderEquipmentList(){ /* Registered equipment management UI was removed. */ }
function startNewEquipment(){activeSavingRecordId=null;editingEquipmentIndex=null; clearEquipmentInput({preserveTariff:true}); $('savingWizard').classList.remove('hidden'); $('savingResult').classList.add('hidden'); setSavingStep(1); $('eqName').focus(); $('savingWizard').scrollIntoView({behavior:'smooth',block:'start'});}
function startAdditionalEquipment(){editingEquipmentIndex=null;clearEquipmentInput({preserveTariff:true});$('savingWizard').classList.remove('hidden');$('savingResult').classList.add('hidden');setSavingStep(1);$('eqName').focus();$('savingWizard').scrollIntoView({behavior:'smooth',block:'start'});}
function editEquipment(i){const it=equipmentItems[i]; if(!it)return; $('savingWizard').classList.remove('hidden'); $('savingResult').classList.add('hidden'); editingEquipmentIndex=i; $('eqName').value=it.name||''; $('loadCurveVerified').checked=!!it.loadCurveVerified; $('loadMode').value=it.loadMode||'direct'; $('motorRated').value=it.motorRated||5.5; $('motorUnit').value=it.motorUnit||'kW'; $('motorEfficiency').value=it.motorEfficiency||90; $('oldLoadFactor').value=it.oldLoadFactor||100; $('newLoadFactor').value=it.newLoadFactor||100; $('inverterEnabled').checked=!!it.inverterEnabled; $('oldHz').value=it.oldHz||60; $('newHz').value=it.newHz||45; $('loadCurve').value=String(it.loadCurve??3); $('oldKw').value=it.oldKw; $('newKw').value=it.newKw; $('periodStart').value=it.dateStart||'2026-01-01'; $('periodEnd').value=it.dateEnd||'2026-12-31'; syncCalendarRange(false); $('weekdayDays').value=it.weekdayDays??calendarBaseCounts.weekday; $('saturdayDays').value=it.saturdayDays??calendarBaseCounts.saturday; $('holidayDays').value=it.holidayDays??calendarBaseCounts.holiday; $('oldCount').value=it.oldCount; $('newCount').value=it.newCount; $('oldRunMin').value=it.oldRunMin; $('newRunMin').value=it.newRunMin; $('sameKw').checked=it.oldKw===it.newKw; $('sameCount').checked=it.oldCount===it.newCount; $('sameRunMin').checked=it.oldRunMin===it.newRunMin; $('eqCalcDays').value=it.calcDays||365; $('sameTimeNonWinter').checked=JSON.stringify(it.oldNonWinter||[])===JSON.stringify(it.newNonWinter||[]); $('sameTimeWinter').checked=JSON.stringify(it.oldWinter||[])===JSON.stringify(it.newWinter||[]); sameTimeSelections.nonWinter=$('sameTimeNonWinter').checked; sameTimeSelections.winter=$('sameTimeWinter').checked; timeRanges.oldNonWinter=(it.oldNonWinter||[]).map(h=>h); timeRanges.newNonWinter=(it.newNonWinter||[]).map(h=>h); timeRanges.oldWinter=(it.oldWinter||[]).map(h=>h); timeRanges.newWinter=(it.newWinter||[]).map(h=>h); ['oldNonWinter','newNonWinter','oldWinter','newWinter'].forEach(k=>{timeRanges[k]=hoursToRanges(timeRanges[k]);}); renderTimeSelectors(); $('sameTimeNonWinter').checked=JSON.stringify(it.oldNonWinter||[])===JSON.stringify(it.newNonWinter||[]); $('sameTimeWinter').checked=JSON.stringify(it.oldWinter||[])===JSON.stringify(it.newWinter||[]); sameTimeSelections.nonWinter=$('sameTimeNonWinter').checked; sameTimeSelections.winter=$('sameTimeWinter').checked; syncSameInputs(); syncSameTimes(false);  updateDayTypeHint(); updateLoadCalculation(); setSavingStep(1); $('savingStepHelp').textContent='선택한 설비의 입력값을 불러왔습니다. 수정 후 마지막 단계에서 다시 등록하세요.'; document.querySelector('[data-saving-step="1"]').scrollIntoView({behavior:'smooth',block:'start'});}
function hoursToRanges(hours){const a=[...new Set(hours)].sort((x,y)=>x-y),out=[]; for(const h of a){const last=out[out.length-1]; if(last&&h===last.end)last.end++; else out.push({start:h,end:h+1});} return out;}
function removeEquipment(i){equipmentItems.splice(i,1); renderEquipmentList(); if(equipmentItems.length) renderSavingReport(); else $('savingResult').classList.add('hidden');}
function hoursChanged(it){return selectedComparable(it.oldNonWinter)!==selectedComparable(it.newNonWinter) || selectedComparable(it.oldWinter)!==selectedComparable(it.newWinter) || it.oldRunMin!==it.newRunMin}
function selectedComparable(arr){return (arr && arr.length ? arr : []).join(',')}
function powerChanged(it){return it.oldKw!==it.newKw || it.oldCount!==it.newCount || (!!it.inverterEnabled && it.oldHz!==it.newHz)}
function classifyItem(it){const p=powerChanged(it), h=hoursChanged(it); if(p&&h) return '복합 절감'; if(p) return it.inverterEnabled?'인버터 운전조건 변경':'전력량 절감'; if(h) return '운전시간 변경'; return '변경 없음'}

function seasonOfDate(d){const m=d.getMonth()+1; if([6,7,8].includes(m)) return 'summer'; if([3,4,5,9,10].includes(m)) return 'springAutumn'; return 'winter'}
function opGroupOfSeason(season){return season==='winter'?'winter':'nonWinter'}
const ANNUAL_DAYS = {summer:92, springAutumn:153, winter:120};
function getItemDays(item){return Math.max(0,Math.floor(Number(item.weekdayDays)||0)+Math.floor(Number(item.saturdayDays)||0)+Math.floor(Number(item.holidayDays)||0));}
function itemSeasonDays(item){
 if(item.calendarSeasonMix){const out={summer:0,springAutumn:0,winter:0};Object.entries(item.calendarSeasonMix).forEach(([season,v])=>out[season]=Number(v.weekday||0)+Number(v.saturday||0)+Number(v.holiday||0));return out;}
 if(item.allYear) return {...ANNUAL_DAYS};
 const days=Math.max(1,Math.floor(Number(item.calcDays)||getItemDays(item)));
 if(days>=245)return {summer:days*ANNUAL_DAYS.summer/365,springAutumn:days*ANNUAL_DAYS.springAutumn/365,winter:days*ANNUAL_DAYS.winter/365};
 if(item.season==='springSummerAutumn')return {summer:days*ANNUAL_DAYS.summer/(ANNUAL_DAYS.summer+ANNUAL_DAYS.springAutumn),springAutumn:days*ANNUAL_DAYS.springAutumn/(ANNUAL_DAYS.summer+ANNUAL_DAYS.springAutumn),winter:0};
 return {summer:0,springAutumn:0,winter:0,[item.season||'springAutumn']:days};
}
function periodLabel(item){return item.dateStart&&item.dateEnd?`${item.dateStart} ~ ${item.dateEnd} · 운전 ${getItemDays(item)}일`:item.allYear?'연중운전 365일':`${seasonsShortKo[item.season]||'기간 지정'} ${getItemDays(item)}일`}
function touKind(season,h){ if(h>=22||h<8) return 'light'; if(season==='winter'){ if((h>=9&&h<12)||(h>=16&&h<19)) return 'peak'; return 'mid'; } if(h>=15&&h<21) return 'peak'; return 'mid'; }
function tariffById(){return getTariffs().find(t=>t.id===$('saveTariff').value)||getTariffs()[0]}
function tariffVersionText(){return appTariffVersion || '요금표 기준 미지정'}
function tariffSeasonBasisText(){return '일반·산업용 기준: 여름철 6~8월, 봄·가을철 3~5월·9~10월, 겨울철 11~2월'}
function rateFor(tariff,season,kind){ if(tariff.type==='tou') return tariff.energy[season][kind]; return tariff.energy[season]; }
function itemHours(item,changed,opGroup){const raw=changed?(opGroup==='winter'?item.newWinter:item.newNonWinter):(opGroup==='winter'?item.oldWinter:item.oldNonWinter); return raw && raw.length ? raw : Array.from({length:24},(_,i)=>i)}
function itemRunFactor(item,changed){const min=changed?item.newRunMin:item.oldRunMin; return (Number(min)||0)/60}
function itemDayMix(item,seasonDays,season){
  if(item.calendarSeasonMix?.[season]){const v=item.calendarSeasonMix[season],sat=Number(v.saturday)||0,hol=Number(v.holiday)||0;return {weekday:Number(v.weekday)||0,saturday:sat,holiday:hol,discountSaturdayRatio:sat>0?Math.min(1,(Number(v.discountSaturday)||0)/sat):0,discountHolidayRatio:hol>0?Math.min(1,(Number(v.discountHoliday)||0)/hol):0};}
  let w=Number(item.weekdayDays)||0, s=Number(item.saturdayDays)||0, h=Number(item.holidayDays)||0;
  if(w+s+h<=0){const totalDays=item.allYear?365:getItemDays(item); if(item.allYear){w=250;s=52;h=63;}else{w=Math.floor(totalDays*5/7);s=Math.floor(totalDays/7);h=totalDays-w-s;}}
  const total=Math.max(1,w+s+h);
  const sat=seasonDays*(s/total), holiday=seasonDays*(h/total); return {weekday:seasonDays*(w/total),saturday:sat,holiday,discountSaturdayRatio:sat>0?Math.min(1,(Number(item.discountSaturdayDays)||0)/sat):0,discountHolidayRatio:holiday>0?Math.min(1,(Number(item.discountHolidayDays)||0)/holiday):0};
}
function isIndustrialB(tariff){return /산업용\s*\(을\)/.test(String(tariff?.label||''));}
function kwhBySeasonAndKind(item,changed,season,opGroup,dayType='weekday'){
  const hours=itemHours(item,changed,opGroup), kw=(changed?item.newKw:item.oldKw)*(changed?item.newCount:item.oldCount), f=itemRunFactor(item,changed);
  const out={light:0,mid:0,peak:0,total:0,discount_light:0,discount_mid:0,discount_peak:0};
  hours.forEach(h=>{
    let kind=touKind(season,h);
    if(dayType==='holiday') kind='light';
    else if(dayType==='saturday' && kind==='peak') kind='mid';
    const kwh=kw*f; out[kind]+=kwh; out.total+=kwh;
    if(season==='springAutumn' && dayType!=='weekday' && h>=11 && h<14) out['discount_'+kind]+=kwh;
  });
  return out;
}
function calcItem(item,tariff){
  const r={oldKwh:0,newKwh:0,oldMoney:0,newMoney:0,bySeason:{summer:0,springAutumn:0,winter:0}};
  const daysBySeason=itemSeasonDays(item), hasWeekendDiscount=isIndustrialB(tariff);
  Object.entries(daysBySeason).forEach(([season,days])=>{
    if(!days) return;
    const opGroup=opGroupOfSeason(season), mix=itemDayMix(item,days,season);
    ['weekday','saturday','holiday'].forEach(dayType=>{
      const dayCount=mix[dayType]; if(!dayCount) return;
      const old=kwhBySeasonAndKind(item,false,season,opGroup,dayType), neu=kwhBySeasonAndKind(item,true,season,opGroup,dayType);
      ['light','mid','peak'].forEach(k=>{
        const rate=rateFor(tariff,season,k);
        r.oldMoney+=old[k]*rate*dayCount; r.newMoney+=neu[k]*rate*dayCount;
      });
      if(hasWeekendDiscount && season==='springAutumn' && dayType!=='weekday'){
        const eligibleRatio=dayType==='saturday'?mix.discountSaturdayRatio:mix.discountHolidayRatio;
        ['light','mid','peak'].forEach(k=>{
          r.oldMoney-=old['discount_'+k]*rateFor(tariff,season,k)*0.5*dayCount*eligibleRatio;
          r.newMoney-=neu['discount_'+k]*rateFor(tariff,season,k)*0.5*dayCount*eligibleRatio;
        });
      }
      r.oldKwh+=old.total*dayCount; r.newKwh+=neu.total*dayCount;
    });
    r.bySeason[season]+=days;
  });
  r.saveKwh=r.oldKwh-r.newKwh; r.saveMoney=r.oldMoney-r.newMoney; r.saveRate=r.oldKwh>0?r.saveKwh/r.oldKwh*100:0; return r;
}
function renderSavingReport(){
  try{
    if(!equipmentItems.length) throw new Error('설비를 먼저 추가하세요.');
    const tariff=tariffById();
    const unverified=equipmentItems.find(it=>it.inverterEnabled&&(!it.loadCurveVerified)); if(unverified) throw new Error(`${unverified.name}: 실제 부하 특성이 확인되지 않아 확정 산출을 중단했습니다. 제조사 자료 또는 현장 실측으로 부하 특성을 확인한 뒤 다시 등록하세요.`); const results=equipmentItems.map(it=>({item:it, calc:calcItem(it,tariff)}));
    const total=results.reduce((a,x)=>{a.oldKwh+=x.calc.oldKwh; a.newKwh+=x.calc.newKwh; a.saveKwh+=x.calc.saveKwh; a.saveMoney+=x.calc.saveMoney; return a},{oldKwh:0,newKwh:0,saveKwh:0,saveMoney:0});
    total.saveRate=total.oldKwh?total.saveKwh/total.oldKwh*100:0;
    $('savingResult').innerHTML=`<div class="card" id="savingReport"><h3>전력절감 검토 결과</h3><div class="basis"><b>계약종별</b>: ${esc(tariff.label)}<br><b>요금표 기준</b>: ${tariffVersionText()} 시행<br><b>산정방식</b>: 설비별 산정기간 적용</div><div class="basis"><b>운전일 구분 적용:</b> 설비별로 입력한 평일·토요일·일요일/공휴일 일수를 기준으로 계산합니다. 토요일 최대부하 사용량은 중간부하, 일요일·공휴일 사용량은 경부하로 계량합니다.${isIndustrialB(tariff)?' 봄·가을철 11~14시 50% 할인은 날짜별로 선택한 대상일을 집계해 반영했습니다.':''} 실제 청구액과 차이가 있을 수 있습니다.</div>${rateTable(tariff)}${conditionTable(results)}${effectTable(results,total)}${basisDetails(results)}</div><div class="actions report-actions saving-pdf-action"><button class="primary" id="savingRecordSaveButton" type="button">${activeSavingRecordId?'검토자료 업데이트':'검토자료 저장'}</button></div>`;
    $('savingResult').classList.remove('hidden');
    $('savingRecordSaveButton')?.addEventListener('click', saveCurrentSavingArchive);
  }catch(e){alert(e.message)}
}
function conditionText(kw,count){return `${num(kw,2)}kW × ${count}대 = ${num(kw*count,2)}kW`}
function installTable(results){return `<h4>1. 설치현황</h4><div class="table-wrap"><table class="report-table mobile-card-table"><thead><tr><th>No</th><th>설비명</th><th>산정기간</th><th>기존 조건</th><th>변경 조건</th><th>절감 구분</th></tr></thead><tbody>${results.map((x,i)=>{const same=!powerChanged(x.item); const oldTxt=conditionText(x.item.oldKw,x.item.oldCount); const newTxt=same?'변경 없음':conditionText(x.item.newKw,x.item.newCount); return `<tr><td data-label="번호" class="center">${i+1}</td><td data-label="설비명">${esc(x.item.name)}</td><td data-label="산정기간">${periodLabel(x.item)}</td><td data-label="기존 조건" class="right">${oldTxt}</td><td data-label="변경 조건" class="right">${newTxt}</td><td data-label="절감 구분">${classifyItem(x.item)}</td></tr>`}).join('')}</tbody></table></div>`}
function operationText(item,group,changed,season){
  const raw=changed?(group==='winter'?item.newWinter:item.newNonWinter):(group==='winter'?item.oldWinter:item.oldNonWinter);
  const hours=itemHours(item,changed,group);
  const runMin=changed?item.newRunMin:item.oldRunMin;
  const f=itemRunFactor(item,changed);
  if(hours.length===24 && Number(runMin)===60) return '24시간 운전';
  if(hours.length===24 && Number(runMin)<60) return `24시간 기준<br>가동 ${runMin}분 / 정지 ${60-runMin}분`;
  const by={light:[],mid:[],peak:[]};
  hours.forEach(h=>by[touKind(season,h)].push(h));
  const lines=['light','mid','peak'].filter(k=>by[k].length).map(k=>`${loadKo[k]} ${num(by[k].length*f,2)}h/일 (${compressHours(by[k])})`);
  if(Number(runMin)<60) lines.push(`가동 ${runMin}분 / 정지 ${60-runMin}분`);
  return lines.join('<br>') || '24시간 운전';
}
function actualRunHours(item,group,changed){return itemHours(item,changed,group).length*itemRunFactor(item,changed)}
function groupSaveKwh(item,season,group,days){
  const mix=itemDayMix(item,days,season); let saved=0;
  ['weekday','saturday','holiday'].forEach(dayType=>{const count=mix[dayType]; if(!count)return; const old=kwhBySeasonAndKind(item,false,season,group,dayType); const neu=kwhBySeasonAndKind(item,true,season,group,dayType); saved+=(old.total-neu.total)*count;});
  return saved;
}
function conditionTable(results){
  const cards=[];
  results.forEach((x,i)=>{
    const it=x.item;
    const dayMap=itemSeasonDays(it);
    const groups=[];
    const nonWinterDays=(dayMap.springAutumn||0)+(dayMap.summer||0);
    if(nonWinterDays>0) groups.push({label:'봄·여름·가을',season:'springAutumn',group:'nonWinter',days:nonWinterDays});
    if((dayMap.winter||0)>0) groups.push({label:'겨울철',season:'winter',group:'winter',days:dayMap.winter});
    groups.forEach(g=>{
      const oldOp=operationText(it,g.group,false,g.season).replace(/<br>/g,' · ');
      const newOp=operationText(it,g.group,true,g.season).replace(/<br>/g,' · ');
      const oldPower=conditionText(it.oldKw,it.oldCount)+(it.inverterEnabled?` · ${it.oldHz}Hz`:'' );
      const newPower=powerChanged(it)?conditionText(it.newKw,it.newCount)+(it.inverterEnabled?` · ${it.newHz}Hz`:''):'부하 변경 없음';
      const oldHours=actualRunHours(it,g.group,false), newHours=actualRunHours(it,g.group,true);
      const delta=oldHours-newHours;
      const saved=groupSaveKwh(it,g.season,g.group,g.days);
      cards.push(`<article class="saving-condition-card">
        <header class="saving-condition-card-head"><div><span class="saving-condition-index">${String(i+1).padStart(2,'0')}</span><strong>${esc(it.name)}</strong></div><span>${g.label} · ${num(g.days,1)}일 적용</span></header>
        <div class="saving-condition-compare">
          <section class="saving-condition-side saving-condition-old"><span class="saving-condition-label">기존 운전조건</span><strong>${oldPower}</strong><p>${esc(oldOp)}</p></section>
          <section class="saving-condition-side saving-condition-new"><span class="saving-condition-label">변경 운전조건</span><strong>${newPower}</strong><p>${esc(newOp)}</p></section>
        </div>
        <footer class="saving-condition-outcomes"><div><span>가동시간 변화</span><strong>${delta>0?'-':''}${num(Math.abs(delta),2)}시간/일</strong></div><div><span>산정기간 절감량</span><strong>${num(saved,0)} kWh</strong></div></footer>
      </article>`);
    });
  });
  return `<section class="saving-condition-report"><h4>1. 설비별 기존·변경 운전조건 비교</h4><div class="saving-condition-card-list">${cards.join('')}</div></section>`;
}

function effectTable(results){return `<section class="saving-effect-report"><h4>2. 절감효과</h4><div class="saving-effect-card-list">${results.map((x,i)=>`<article class="saving-effect-card"><header><span>${String(i+1).padStart(2,'0')}</span><strong>${esc(x.item.name)}</strong></header><div class="saving-effect-metrics"><div><span>기존 사용전력</span><strong>${num(x.calc.oldKwh,0)} kWh</strong></div><div><span>변경 사용전력</span><strong>${num(x.calc.newKwh,0)} kWh</strong></div><div class="saving-effect-highlight"><span>산정기간 절감전력</span><strong>${num(x.calc.saveKwh,0)} kWh</strong></div><div><span>절감률</span><strong>${num(x.calc.saveRate,1)}%</strong></div><div class="saving-effect-highlight"><span>산정기간 절감금액</span><strong>${won(x.calc.saveMoney)}</strong></div></div></article>`).join('')}</div></section>`}
function seasonPeriod(s){return s==='summer'?'6월~8월':s==='springAutumn'?'3월~5월, 9월~10월':s==='springSummerAutumn'?'3월~10월':'11월~2월'}
function rateTable(tariff){
  const rows=['summer','springAutumn','winter'].map(s=>{
    if(tariff.type==='tou'){
      const e=tariff.energy[s];
      return `<tr><td>${seasonsShortKo[s]}</td><td>${seasonPeriod(s)}</td><td>${e.light}</td><td>${e.mid}</td><td>${e.peak}</td></tr>`
    }
    return `<tr><td>${seasonsShortKo[s]}</td><td>${seasonPeriod(s)}</td><td colspan="3">${tariff.energy[s]}</td></tr>`
  }).join('');
  return `<h4>적용 전력량요금표</h4><div class="basis">요금표 기준: ${tariffVersionText()} 시행 · ${tariffSeasonBasisText()}${isIndustrialB(tariff)?' · 산업용(을) 봄·가을철 주말·공휴일 11~14시 50% 할인은 별도 반영':''}</div><div class="table-wrap"><table class="report-table"><thead><tr><th rowspan="2">계절</th><th rowspan="2">적용기간</th><th colspan="3">전력량요금 (원/kWh)</th></tr><tr><th>경부하</th><th>중간부하</th><th>최대부하</th></tr></thead><tbody>${rows}</tbody></table></div>`
}
function loadCurveName(item){return Number(item.loadCurve)===3?'팬·펌프형(세제곱)':Number(item.loadCurve)===1?'정토크형(선형)':'정출력형(일정)'}
function basisDetails(results){const cards=results.map((x,i)=>{const load=x.item.loadMode==='motor'?'모터 정격출력 × 부하율 ÷ 효율':'실측 유효전력(kW) 직접 입력';const condition=`${x.item.inverterEnabled?`${loadCurveName(x.item)} · 확인 체크 완료 · ${x.item.loadMode==='motor'?`(${x.item.oldHz}/60)^${x.item.loadCurve} → (${x.item.newHz}/60)^${x.item.loadCurve}`:`(${x.item.newHz}/${x.item.oldHz})^${x.item.loadCurve}`}`:'인버터 주파수 보정 미적용'} · 날짜별 계절·요일 자동 배분 · 대수 × 가동시간 × 실제 운전일수`;return `<article class="saving-basis-card"><h5><span>${String(i+1).padStart(2,'0')}</span>${esc(x.item.name)}</h5><div><span>산정기간</span><strong>${periodLabel(x.item)}</strong></div><div><span>부하 산정</span><strong>${load}</strong></div><div><span>계산 조건</span><strong>${condition}</strong></div></article>`}).join('');return `<details class="saving-basis-details"><summary aria-label="계산근거 및 산정기준 보기" title="계산근거 보기"><span class="saving-basis-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h2m4 0h2M8 15h2m4 0h2M8 18h2m4 0h2"/></svg></span></summary><div class="saving-basis-content"><div class="saving-basis-card-list">${cards}</div><div class="basis saving-basis-formula">연 절감전력량 = 기존 사용량 - 변경 사용량<br>연 절감 예상금액 = 시간대별 사용전력량 × 적용 전력량요금 단가<br>모터 효율과 부하율은 입력값을 사용하며, 인버터 주파수별 부하는 선택한 부하특성 비례식으로 산정한 근사치입니다. 실제 절감량은 전력계 실측으로 확인해야 합니다.</div></div></details>`}
function compressHours(hours){ if(!hours.length) return ''; const sorted=[...hours].sort((a,b)=>a-b); const ranges=[]; let start=sorted[0], prev=sorted[0]; for(let i=1;i<=sorted.length;i++){ if(sorted[i]===prev+1){prev=sorted[i]; continue;} ranges.push(`${String(start).padStart(2,'0')}:00~${String((prev+1)%24).padStart(2,'0')}:00`); start=prev=sorted[i]; } return ranges.join(', '); }



function initTariffAdmin(){
  const box=$('tariffInfo');
  if(!box || !getTariffs().length) return;
  const touCount=getTariffs().filter(t=>t.type==='tou').length;
  const flatCount=getTariffs().filter(t=>t.type==='flat').length;
  const verifyNote=appTariffMeta.verificationNote || '공식 원문 대조 상태를 확인할 수 없습니다.';
  box.innerHTML=`<details class="tariff-info-details"><summary>요금표 기준 및 데이터 상태 확인</summary><div class="tariff-info-content"><div class="table-wrap"><table class="report-table"><tbody>
    <tr><th>탑재 요금표 기준일</th><td>${esc(tariffVersionText())} 시행</td></tr>
    <tr><th>계약종별</th><td>${getTariffs().length}개 (시간대별 ${touCount}개, 단일요금 ${flatCount}개)</td></tr>
    <tr><th>데이터 상태</th><td>${validationBadge(appTariffValidation)}</td></tr>
    <tr><th>계절 구분</th><td>${tariffSeasonBasisText()}</td></tr>
    <tr><th>데이터 확인일</th><td>${esc(appTariffMeta.reviewedOn || '-')}</td></tr>
    <tr><th>출처</th><td>${esc(appTariffMeta.source || '내장 데이터')} ${appTariffMeta.sourceUrl?`· <a href="${esc(appTariffMeta.sourceUrl)}" target="_blank" rel="noopener">한전 요금표 안내</a>`:''}</td></tr>
  </tbody></table></div><div class="basis">${esc(verifyNote)}</div>${validationList(appTariffValidation)}</div></details>`;
  $('tariffBrowseSelect').addEventListener('change',renderTariffBrowse);
  $('tariffCategory').addEventListener('change',populateTariffBrowse);
  $('tariffSearch').addEventListener('input',populateTariffBrowse);
  populateTariffBrowse();
  $('tariffPdfAnalyze')?.addEventListener('click', analyzeTariffPdf);
  $('tariffPdfClear')?.addEventListener('click', clearTariffPdfResult);
}
function tariffCategoryOf(t){
  const m=String(t.label||'').match(/^(일반용|산업용|교육용|농사용|주택용|가로등|심야)/);
  return m?m[1]:'기타';
}
function populateTariffBrowse(){
  const category=$('tariffCategory')?.value||'', query=($('tariffSearch')?.value||'').trim().toLowerCase();
  const list=getTariffs().filter(t=>(!category||tariffCategoryOf(t)===category)&&(!query||String(t.label+' '+t.note+' '+t.id).toLowerCase().includes(query)));
  $('tariffBrowseSelect').innerHTML=list.map(t=>`<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('');
  if(!list.length){
    $('tariffBrowseResult').innerHTML='<p class="help">검색 조건에 맞는 계약종별이 없습니다. 검색어를 지우거나 분류를 전체로 변경하세요.</p>';
    return;
  }
  renderTariffBrowse();
}
function renderTariffBrowse(){
  const t=getTariffs().find(x=>x.id===$('tariffBrowseSelect').value);
  if(!t) return;
  const seasonRows=['summer','springAutumn','winter'].map(s=>{
    const e=t.energy[s];
    const vals=t.type==='tou'
      ? `<td>${num(e.light,1)}</td><td>${num(e.mid,1)}</td><td>${num(e.peak,1)}</td>`
      : `<td colspan="3">${num(e,1)}</td>`;
    return `<tr><th>${seasonsShortKo[s]}</th><td>${seasonPeriod(s)}</td>${vals}</tr>`;
  }).join('');
  const kindHeader=t.type==='tou'?'<th>경부하</th><th>중간부하</th><th>최대부하</th>':'<th colspan="3">단일 전력량요금</th>';
  $('tariffBrowseResult').innerHTML=`<div class="tariff-detail-head"><div><h4>${esc(t.label)}</h4><p class="help">${esc(t.note||'계약 조건 별도 확인')}</p></div><span class="badge warn">탑재 데이터 기준</span></div><div class="metric-grid"><div class="metric"><span>기본요금</span><strong>${won(t.basic)}<small> / kW</small></strong></div><div class="metric"><span>전력량요금 유형</span><strong>${t.type==='tou'?'시간대별':'계절별 단일'}</strong></div></div><h4>계절별 전력량요금 <span class="small">(원/kWh)</span></h4><div class="table-wrap"><table class="report-table"><thead><tr><th>계절</th><th>적용기간</th>${kindHeader}</tr></thead><tbody>${seasonRows}</tbody></table></div><h4>계절별 부하 시간대 <span class="small">(일반용(을)·산업용(을) 등 시간대별 요금 적용 계약 기준)</span></h4>
    <div class="table-wrap"><table class="report-table tariff-timeband-table">
      <thead><tr><th>구분</th><th>여름철·봄/가을철<br>(3월~10월, 평일)</th><th>겨울철<br>(11월~2월)</th></tr></thead>
      <tbody>
        <tr><th>경부하</th><td>22:00~08:00</td><td>22:00~08:00</td></tr>
        <tr><th>중간부하</th><td>08:00~15:00<br>21:00~22:00</td><td>08:00~09:00<br>12:00~16:00<br>19:00~22:00</td></tr>
        <tr><th>최대부하</th><td>15:00~21:00</td><td>09:00~12:00<br>16:00~19:00</td></tr>
      </tbody>
    </table></div>
    <p class="basis">※ 첨부 한전 요금표(2026.06.01 시행)의 평일 시간대 기준입니다. 산업용(을) 봄·가을철 주말 할인, 공휴일의 별도 계량 기준 및 계약종별별 적용 여부는 요금표와 약관을 확인하세요.</p>`;
}


let tariffPdfRawText = '';
let tariffPdfFileName = '';
let tariffPdfEffectiveDate = '';
let tariffWorkingContracts = [];
let tariffWorkingVersion = '';

function downloadTextFile(filename, text, mime='application/json;charset=utf-8'){
  try{
    const blob=new Blob([text||''],{type:mime});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download=filename;
    a.style.display='none';
    document.body.appendChild(a);
    a.click();
    setTimeout(()=>{ URL.revokeObjectURL(url); a.remove(); }, 700);
  }catch(e){ alert('다운로드 실패: '+e.message); }
}
function clearTariffPdfResult(){
  if($('tariffPdfFile')) $('tariffPdfFile').value='';
  if($('tariffPdfResult')){ $('tariffPdfResult').innerHTML=''; $('tariffPdfResult').classList.add('hidden'); }
  if($('tariffEditor')){ $('tariffEditor').innerHTML=''; $('tariffEditor').classList.add('hidden'); }
  tariffPdfRawText=''; tariffPdfFileName=''; tariffPdfEffectiveDate='';
  tariffWorkingContracts=[]; tariffWorkingVersion='';
}
function normalizeTariffText(s){
  return String(s||'').replace(/[ⅠⅡⅢ]/g,m=>({'Ⅰ':'1','Ⅱ':'2','Ⅲ':'3'}[m]||m))
    .replace(/[\s\u00a0·ㆍ,，.\-_/()（）\[\]{}]/g,'').replace(/전력/g,'').toLowerCase();
}
function findTariffEffectiveDate(text){
  const patterns=[
    /(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(?:부터|시행)/,
    /(20\d{2})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})\s*(?:부터|시행)?/
  ];
  for(const re of patterns){
    const m=String(text).match(re);
    if(m) return `${m[1]}-${String(m[2]).padStart(2,'0')}-${String(m[3]).padStart(2,'0')}`;
  }
  return '';
}
async function extractPdfText(file){
  if(typeof pdfjsLib==='undefined') throw new Error('PDF 분석 라이브러리를 불러오지 못했습니다. 인터넷 연결 후 다시 시도하세요.');
  pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
  let text='';
  for(let p=1;p<=pdf.numPages;p++){
    const page=await pdf.getPage(p), content=await page.getTextContent();
    const items=content.items.map(x=>({str:x.str,x:x.transform?.[4]||0,y:x.transform?.[5]||0})).filter(x=>String(x.str).trim());
    const rows=[];
    items.sort((a,b)=>Math.abs(b.y-a.y)>3?b.y-a.y:a.x-b.x).forEach(it=>{
      let row=rows.find(r=>Math.abs(r.y-it.y)<3);
      if(!row){row={y:it.y,items:[]};rows.push(row);}
      row.items.push(it);
    });
    const lines=rows.sort((a,b)=>b.y-a.y).map(r=>r.items.sort((a,b)=>a.x-b.x).map(i=>i.str).join(' ').trim()).filter(Boolean);
    text+=`\n--- page ${p} ---\n${lines.join('\n')}`;
  }
  return {text,pages:pdf.numPages};
}
function tariffInputValue(t, path){
  if(path==='basic') return Number(t.basic);
  const [season,key]=path.split('.');
  return key ? Number(t.energy?.[season]?.[key]) : Number(t.energy?.[season]);
}
function tariffEditorFields(t){
  const fields=[{key:'basic',label:'기본요금',unit:'원/kW'}];
  ['summer','springAutumn','winter'].forEach(season=>{
    if(t.type==='tou'){
      ['light','mid','peak'].forEach(k=>fields.push({key:`${season}.${k}`,label:`${seasonsShortKo[season]} ${loadKo[k]}`,unit:'원/kWh'}));
    }else fields.push({key:season,label:`${seasonsShortKo[season]} 전력량요금`,unit:'원/kWh'});
  });
  return fields;
}
function renderTariffEditor(){
  const editor=$('tariffEditor');
  if(!editor) return;
  const rows=tariffWorkingContracts.map((t,i)=>{
    const fields=tariffEditorFields(t);
    const controls=fields.map(f=>`<label class="tariff-edit-field">${esc(f.label)}<span class="tariff-input-line"><input type="number" step="0.1" min="0.1" data-tariff-index="${i}" data-tariff-path="${f.key}" value="${tariffInputValue(t,f.key)}"><small>${f.unit}</small></span></label>`).join('');
    return `<details class="tariff-edit-contract" open><summary><strong>${esc(t.label)}</strong><span>${t.type==='tou'?'시간대별':'계절별 단일'}</span></summary><div class="tariff-edit-grid">${controls}</div></details>`;
  }).join('');
  editor.innerHTML=`<div class="tariff-editor-head"><div><h4>요금 단가 검토 및 수정</h4><p class="help">기존 값이 미리 입력되어 있습니다. PDF 원문과 비교해 변경된 단가만 수정하세요. 자동 추출이 불확실한 값은 직접 확인해야 합니다.</p></div><label>신규 시행일<input id="tariffNewEffectiveDate" type="date" value="${esc(tariffWorkingVersion)}"></label></div>
    <div class="tariff-editor-actions"><button id="tariffApplyBtn" class="primary" type="button">검토한 요금표 적용</button><button id="tariffDownloadBtn" class="secondary" type="button">tariff.json 다운로드</button></div>
    <div id="tariffChangeSummary" class="basis">단가를 수정하면 변경 내역이 여기에 표시됩니다.</div>
    <div class="tariff-edit-list">${rows}</div>
    <div class="tariff-editor-actions"><button id="tariffApplyBtnBottom" class="primary" type="button">검토한 요금표 적용</button><button id="tariffDownloadBtnBottom" class="secondary" type="button">tariff.json 다운로드</button></div>`;
  editor.classList.remove('hidden');
  editor.querySelectorAll('[data-tariff-index]').forEach(input=>input.addEventListener('input',updateTariffChangeSummary));
  $('tariffApplyBtn').addEventListener('click',applyTariffEditor);
  $('tariffApplyBtnBottom').addEventListener('click',applyTariffEditor);
  $('tariffDownloadBtn').addEventListener('click',downloadEditedTariffJson);
  $('tariffDownloadBtnBottom').addEventListener('click',downloadEditedTariffJson);
  updateTariffChangeSummary();
}
function collectTariffEditorValues(){
  const contracts=JSON.parse(JSON.stringify(tariffWorkingContracts));
  $('tariffEditor').querySelectorAll('[data-tariff-index]').forEach(input=>{
    const i=Number(input.dataset.tariffIndex), path=input.dataset.tariffPath, value=Number(input.value);
    if(!Number.isFinite(value)||value<=0) throw new Error(`${contracts[i].label}의 ${path} 단가를 확인하세요.`);
    if(path==='basic') contracts[i].basic=value;
    else{
      const [season,key]=path.split('.');
      if(key) contracts[i].energy[season][key]=value;
      else contracts[i].energy[season]=value;
    }
  });
  return contracts;
}
function updateTariffChangeSummary(){
  const box=$('tariffChangeSummary'); if(!box) return;
  try{
    const now=collectTariffEditorValues(), changes=[];
    now.forEach((t,i)=>tariffEditorFields(t).forEach(f=>{
      const before=tariffInputValue(tariffWorkingContracts[i],f.key), after=tariffInputValue(t,f.key);
      if(Math.abs(before-after)>0.00001) changes.push(`${t.label} · ${f.label}: ${before} → ${after} ${f.unit}`);
    }));
    box.innerHTML=changes.length?`<strong>수정된 단가 ${changes.length}건</strong><ul>${changes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'변경된 단가가 없습니다. 현재 입력값 그대로 적용할 수 있습니다.';
  }catch(e){ box.textContent=e.message; }
}
function buildTariffJson(contracts){
  const effective=$('tariffNewEffectiveDate')?.value||tariffWorkingVersion||appTariffVersion;
  return {
    ...appTariffMeta,
    schema:appTariffMeta.schema||'electrical-toolbox-pro-tariff-v1',
    version:effective,
    effectiveDate:effective,
    reviewedOn:new Date().toISOString().slice(0,10),
    source:'한국전력공사 요금표 PDF (사용자 업로드)',
    sourceFile:tariffPdfFileName||appTariffMeta.sourceFile||'',
    verificationStatus:'user_reviewed_not_officially_verified',
    verificationNote:'사용자가 PDF 원문과 대조해 적용한 데이터입니다. 한전 공식 원문 전체와 독립적인 전수 검증이 완료되었다는 의미는 아닙니다.',
    contracts
  };
}
function applyTariffEditor(){
  let contracts;
  try{ contracts=collectTariffEditorValues(); }catch(e){ return alert(e.message); }
  const data=buildTariffJson(contracts), validation=validateTariffData(data);
  if(!validation.ok) return alert('요금표 데이터 검증에 실패했습니다.\n'+validation.errors.join('\n'));
  const changes=$('tariffChangeSummary')?.innerText||'변경 내역 없음';
  if(!confirm(`PDF 원문과 단가를 대조했습니까?\n\n${changes}\n\n확인하면 현재 브라우저 세션의 요금표가 새 데이터로 바뀝니다. 다른 사용자에게 반영하려면 tariff.json을 다운로드해 GitHub에 배포해야 합니다.`)) return;
  appTariffs=contracts;
  appTariffMeta=data;
  appTariffVerificationStatus=data.verificationStatus;
  appTariffVersion=data.effectiveDate;
  appTariffValidation=validation;
  tariffJsonStatus=`사용자 검토 요금표 적용 (${appTariffVersion} 시행, ${contracts.length}개 계약종별)`;
  populateTariffBrowse();
  initTariffAdmin();
  $('tariffPdfResult').insertAdjacentHTML('beforeend','<p class="basis"><strong>적용 완료:</strong> 현재 브라우저에서 요금표가 갱신되었습니다. 영구 배포를 위해 아래 tariff.json을 GitHub Pages 저장소에 교체해 주세요.</p>');
}
function downloadEditedTariffJson(){
  try{
    const contracts=collectTariffEditorValues(), data=buildTariffJson(contracts);
    const validation=validateTariffData(data);
    if(!validation.ok) return alert(validation.errors.join('\n'));
    downloadTextFile('tariff.json',JSON.stringify(data,null,2));
  }catch(e){ alert(e.message); }
}
async function analyzeTariffPdf(){
  const file=$('tariffPdfFile')?.files?.[0], box=$('tariffPdfResult');
  if(!file) return alert('분석할 한전 요금표 PDF를 선택하세요.');
  if(!box) return;
  box.classList.remove('hidden');
  box.innerHTML='<div class="basis">PDF 페이지와 텍스트를 분석하는 중입니다...</div>';
  $('tariffEditor')?.classList.add('hidden');
  try{
    const extracted=await extractPdfText(file), text=extracted.text;
    tariffPdfRawText=text; tariffPdfFileName=file.name;
    tariffPdfEffectiveDate=findTariffEffectiveDate(text);
    tariffWorkingVersion=tariffPdfEffectiveDate||appTariffVersion||'';
    tariffWorkingContracts=JSON.parse(JSON.stringify(getTariffs()));
    const textLength=text.replace(/--- page \d+ ---/g,'').trim().length;
    const scanned=textLength<80;
    box.innerHTML=`<h4>PDF 분석 결과</h4><div class="table-wrap"><table class="report-table"><tbody>
      <tr><th>파일명</th><td>${esc(file.name)}</td></tr><tr><th>페이지 수</th><td>${extracted.pages}페이지</td></tr>
      <tr><th>시행일 인식</th><td>${tariffPdfEffectiveDate?esc(tariffPdfEffectiveDate):'자동 인식 실패 — 시행일을 직접 입력하세요.'}</td></tr>
      <tr><th>텍스트 추출량</th><td>${textLength.toLocaleString('ko-KR')}자</td></tr>
      <tr><th>PDF 유형 판정</th><td>${scanned?'스캔 이미지형 또는 텍스트 미포함':'텍스트 추출 가능'}</td></tr>
    </tbody></table></div>
    <div class="basis">${scanned?'이 PDF에서는 텍스트가 거의 추출되지 않았습니다. 현재 버전은 OCR을 지원하지 않으므로 PDF를 열어 단가를 직접 입력해야 합니다.':'PDF 텍스트를 읽었습니다. 표의 셀 구조와 단가를 자동으로 확정하지는 않으므로, 아래 편집 화면에서 원문과 한 항목씩 대조해 주세요.'}</div>
    <details><summary>PDF에서 추출한 텍스트 보기</summary><pre class="tariff-raw-text">${esc(text.slice(0,25000))}</pre></details>
    <div class="actions"><button type="button" class="secondary" id="tariffRawDownload">추출 텍스트 저장</button></div>`;
    $('tariffRawDownload').addEventListener('click',()=>downloadTextFile('kepco-tariff-pdf-extracted.txt',tariffPdfRawText,'text/plain;charset=utf-8'));
    renderTariffEditor();
  }catch(e){ box.innerHTML=`<div class="basis">PDF 분석 실패: ${esc(e.message)}</div>`; }
}

function copyElementText(id){const el=$(id); if(!el) return; navigator.clipboard?.writeText(el.innerText).then(()=>alert('복사했습니다.')).catch(()=>alert('복사에 실패했습니다.'));}
function copySection(btn){const h=btn.closest('h4'); let txt=h.innerText.replace('복사','').trim(); let next=h.nextElementSibling; if(next) txt+='\n'+next.innerText; navigator.clipboard?.writeText(txt).then(()=>alert('복사했습니다.')).catch(()=>alert('복사에 실패했습니다.'));}
const SAVING_ARCHIVE_KEY='electricalToolboxSavingPdfArchiveV1';
let activeSavingRecordId=null;
let selectedSavingArchiveId=null;
function readSavingArchive(){
  try{const raw=localStorage.getItem(SAVING_ARCHIVE_KEY); const parsed=raw?JSON.parse(raw):[]; return Array.isArray(parsed)?parsed:[];}
  catch(e){return [];}
}
function writeSavingArchive(items){
  try{localStorage.setItem(SAVING_ARCHIVE_KEY,JSON.stringify(items)); return true;}
  catch(e){alert('검토자료를 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.'); return false;}
}
function toggleSavingArchivePanel(){
  const panel=$('savingArchivePanel'),button=$('savingArchiveToggle'),backdrop=$('savingArchiveBackdrop');
  if(!panel||!button)return;
  const opening=panel.classList.contains('hidden');
  if(opening){
    panel.classList.remove('hidden'); backdrop?.classList.remove('hidden');
    button.setAttribute('aria-expanded','true');
    selectedSavingArchiveId=null;
    renderSavingArchive();
    $('savingArchiveClose')?.focus();
  }else closeSavingArchivePanel();
}
function closeSavingArchivePanel(){
  $('savingArchivePanel')?.classList.add('hidden');
  $('savingArchiveBackdrop')?.classList.add('hidden');
  $('savingArchiveToggle')?.setAttribute('aria-expanded','false');
}
function savingRecordSnapshot(){
  const report=$('savingReport'); if(!report) return null;
  const copy=report.cloneNode(true);
  copy.querySelectorAll('.report-actions,button').forEach(el=>el.remove());
  const title=(copy.querySelector('h3')?.textContent||'전력절감 검토자료').trim();
  const names=equipmentItems.map(x=>x.name).filter(Boolean);
  const meta=equipmentItems.map(x=>`${x.allYear?'연중운전 365일':`${seasonsShortKo[x.season]||'계절 미지정'} ${getItemDays(x)}일`} · 평일 ${x.weekdayDays??'-'} / 토 ${x.saturdayDays??'-'} / 휴일 ${x.holidayDays??'-'}`).join(' · ');
  return {title,equipmentNames:names,meta,html:copy.innerHTML,equipmentItems:JSON.parse(JSON.stringify(equipmentItems)),tariffId:$('saveTariff').value,tariffVersion:tariffVersionText()};
}
function formatSavedSavingReport(html){
  const template=document.createElement('template'); template.innerHTML=html||'';
  template.content.querySelector('.saving-report-summary')?.remove();
  // Remove any legacy archive intro row (equipment name, timestamp, document icon)
  // above the actual report heading, including wrappers left by older saved formats.
  const resultHeading=[...template.content.querySelectorAll('h1,h2,h3,h4')]
    .find(el=>el.textContent.replace(/\s+/g,' ').trim().includes('전력절감 검토 결과'));
  if(resultHeading){
    let branch=resultHeading;
    while(branch && branch.parentNode){
      let sibling=branch.previousSibling;
      while(sibling){const remove=sibling;sibling=sibling.previousSibling;remove.remove();}
      if(branch.parentNode===template.content)break;
      branch=branch.parentNode;
    }
  }
  const effectHeading=[...template.content.querySelectorAll('h4')].find(el=>el.textContent.trim().startsWith('2. 절감효과'));
  const effectWrap=effectHeading?.nextElementSibling;
  const effectTable=effectWrap?.querySelector('table');
  if(effectHeading&&effectTable&&!effectWrap.classList.contains('saving-effect-card-list')){
    const rows=[...effectTable.querySelectorAll('tbody tr')];
    const cards=rows.map((row,i)=>{const vals=[...row.cells].map(cell=>cell.textContent.trim());const name=vals[0]||'설비';return `<article class="saving-effect-card"><header><span>${String(i+1).padStart(2,'0')}</span><strong>${esc(name)}</strong></header><div class="saving-effect-metrics"><div><span>기존 사용전력</span><strong>${esc(vals[1]||'-')}</strong></div><div><span>변경 사용전력</span><strong>${esc(vals[2]||'-')}</strong></div><div class="saving-effect-highlight"><span>산정기간 절감전력</span><strong>${esc(vals[3]||'-')}</strong></div><div><span>절감률</span><strong>${esc(vals[4]||'-')}</strong></div><div class="saving-effect-highlight"><span>산정기간 절감금액</span><strong>${esc(vals[5]||'-')}</strong></div></div></article>`}).join('');
    const section=document.createElement('section');section.className='saving-effect-report';section.innerHTML=`<h4>2. 절감효과</h4><div class="saving-effect-card-list">${cards}</div>`;effectHeading.replaceWith(section);effectWrap.remove();
  }
  const details=template.content.querySelector('details');
  if(details&&!details.classList.contains('saving-basis-details')){
    const summary=details.querySelector('summary');
    if(summary){summary.innerHTML='<span class="saving-basis-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h2m4 0h2M8 15h2m4 0h2M8 18h2m4 0h2"/></svg></span>';summary.setAttribute('aria-label','계산근거 및 산정기준 보기');summary.setAttribute('title','계산근거 보기');}
    const table=details.querySelector('table');
    if(table){const rows=[...table.querySelectorAll('tbody tr')];const cards=rows.map((row,i)=>{const vals=[...row.cells].map(cell=>cell.textContent.trim());return `<article class="saving-basis-card"><h5><span>${String(i+1).padStart(2,'0')}</span>${esc(vals[0]||'설비')}</h5><div><span>산정기간</span><strong>${esc(vals[1]||'-')}</strong></div><div><span>부하 산정</span><strong>${esc(vals[2]||'-')}</strong></div><div><span>계산 조건</span><strong>${esc(vals[3]||'-')}</strong></div></article>`}).join('');const list=document.createElement('div');list.className='saving-basis-card-list';list.innerHTML=cards;table.closest('.table-wrap')?.replaceWith(list);}
    details.classList.add('saving-basis-details');
  }
  return template.innerHTML;
}
function renderSavingArchive(){
  const host=$('savingArchiveList'); if(!host) return;
  const items=readSavingArchive();
  if(!items.length){selectedSavingArchiveId=null;host.innerHTML='<p class="small saving-archive-empty">저장된 검토자료가 없습니다. 검토 결과 화면에서 검토자료 저장을 눌러 주세요.</p>'; return;}
  const selected=items.find(item=>String(item.id)===String(selectedSavingArchiveId));
  if(selected){
    const editable=Array.isArray(selected.equipmentItems)&&selected.equipmentItems.length>0;
    const equipmentLabel=(Array.isArray(selected.equipmentNames)&&selected.equipmentNames.length?selected.equipmentNames.join(' · '):selected.title||'전력절감 검토자료');
    const dateLabel=selected.updatedAt?`수정 ${selected.updatedAt}`:`저장 ${selected.savedAt||'저장일 미상'}`;
    host.innerHTML=`<div class="saving-archive-detail-head"><button type="button" class="secondary saving-archive-back" onclick="backToSavingArchiveList()">← 설비 이력 목록</button><div class="saving-archive-detail-title"><strong>${esc(equipmentLabel)}</strong><span>${esc(dateLabel)}</span></div></div><div class="saving-record-preview-body saving-record-preview-body-direct">${formatSavedSavingReport(selected.html||'<p>저장된 결과 내용이 없습니다.</p>')}</div><div class="saving-archive-actions"><button type="button" class="primary" onclick="editSavingRecord('${esc(selected.id)}')" ${editable?'':'disabled title="이전 PDF 보관자료는 입력조건이 없어 수정할 수 없습니다."'}>수정</button><button type="button" class="secondary" onclick="deleteSavingArchive('${esc(selected.id)}')">삭제</button></div>`;
    return;
  }
  host.innerHTML=`<div class="saving-archive-history-head"><strong>저장된 설비 검토 이력</strong><span>${items.length}건</span></div><div class="saving-archive-history-list">${items.map(item=>{
    const names=Array.isArray(item.equipmentNames)&&item.equipmentNames.length?item.equipmentNames.join(' · '):(item.title||'전력절감 검토자료');
    const date=item.updatedAt?`수정 ${item.updatedAt}`:`저장 ${item.savedAt||'저장일 미상'}`;
    const count=Array.isArray(item.equipmentItems)?item.equipmentItems.length:0;
    return `<button type="button" class="saving-archive-history-row" data-open-saving-record="${esc(item.id)}"><span class="saving-archive-history-icon" aria-hidden="true">▤</span><span class="saving-archive-history-info"><strong>${esc(names)}</strong><small>${esc(date)}${count?` · 설비 ${count}건`:''}</small></span><span class="saving-archive-history-arrow" aria-hidden="true">›</span></button>`;
  }).join('')}</div>`;
  host.querySelectorAll('[data-open-saving-record]').forEach(button=>button.addEventListener('click',()=>{selectedSavingArchiveId=button.dataset.openSavingRecord;renderSavingArchive();host.scrollTop=0;}));
}
function backToSavingArchiveList(){selectedSavingArchiveId=null;renderSavingArchive();}

function saveCurrentSavingArchive(){
  const snapshot=savingRecordSnapshot(); if(!snapshot) return null;
  const items=readSavingArchive();
  const now=new Date().toLocaleString('ko-KR',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
  let entry;
  if(activeSavingRecordId){
    const index=items.findIndex(x=>x.id===activeSavingRecordId);
    if(index>=0){entry={...items[index],...snapshot,updatedAt:now};items[index]=entry;}
    else activeSavingRecordId=null;
  }
  if(!activeSavingRecordId){entry={id:`${Date.now()}_${Math.random().toString(36).slice(2,8)}`,...snapshot,savedAt:now};items.unshift(entry);activeSavingRecordId=entry.id;}
  if(!writeSavingArchive(items)) return null;
  if(!$('savingArchiveList')?.classList.contains('hidden')) renderSavingArchive();
  const button=$('savingRecordSaveButton'); if(button)button.textContent='검토자료 업데이트';
  alert('전력절감 검토자료를 저장했습니다. 다음에 다시 열어 내용 확인 및 수정이 가능합니다.');
  return entry;
}
function editSavingRecord(id){
  closeSavingArchivePanel();
  const entry=readSavingArchive().find(x=>x.id===id);
  if(!entry||!Array.isArray(entry.equipmentItems)||!entry.equipmentItems.length){alert('이 자료는 이전 PDF 보관 방식으로 저장되어 입력조건이 없습니다. 새 검토자료부터 수정 기능을 사용할 수 있습니다.');return;}
  activeSavingRecordId=id;
  equipmentItems=JSON.parse(JSON.stringify(entry.equipmentItems));
  if(entry.tariffId&&$('saveTariff'))$('saveTariff').value=entry.tariffId;
  // Open the saved record directly at equipment basic information; do not show the equipment-management list.
  $('savingResult').classList.add('hidden');
  $('savingWizard').classList.remove('hidden');
  editEquipment(0);
  $('savingWizard').scrollIntoView({behavior:'smooth',block:'start'});
}
function refreshSavingView(){
  // Reset every expanded/work-in-progress view and return to the blank first step.
  closeSavingArchivePanel();
  activeSavingRecordId=null;
  equipmentItems=[];
  editingEquipmentIndex=null;
  clearEquipmentInput({preserveTariff:true});
  $('savingResult')?.classList.add('hidden');
  $('savingWizard')?.classList.remove('hidden');
  document.querySelectorAll('#saving .saving-record-preview[open]').forEach(el=>{el.open=false;});
  setSavingStep(1);
  window.scrollTo({top:0,behavior:'smooth'});
}

function viewSavingRecord(id){
  const item=readSavingArchive().find(x=>x.id===id); if(!item)return;
  const row=document.querySelector(`[data-saving-record="${CSS.escape(String(id))}"]`);
  const details=row?.querySelector('.saving-record-preview');
  if(details){details.open=true;details.scrollIntoView({behavior:'smooth',block:'nearest'});}
}
function ensureSavingPrintStage(){
  let stage=$('savingPrintStage');
  if(!stage){stage=document.createElement('main'); stage.id='savingPrintStage'; document.body.appendChild(stage);}
  return stage;
}
function savingPdfFileName(entry){
  const raw=(entry?.equipmentNames?.length?entry.equipmentNames.join('_'):entry?.title||'전력절감_검토보고서');
  const safe=String(raw).replace(/[\\/:*?"<>|]/g,'_').replace(/\s+/g,'_').slice(0,70)||'전력절감_검토보고서';
  return `${safe}_${new Date().toISOString().slice(0,10)}.pdf`;
}
function buildProfessionalSavingReport(entry){
  const parser=new DOMParser();
  const source=parser.parseFromString(`<div id="sourceReport">${entry.html||''}</div>`,'text/html');
  const root=source.querySelector('#sourceReport');
  const title=root.querySelector('h3')?.textContent?.trim()||'전력절감 검토 보고서';
  const summary=root.querySelector('.saving-report-summary');
  const metrics=[...(summary?.children||[])].map(el=>({label:el.querySelector('span')?.textContent?.trim()||'',value:el.querySelector('strong')?.textContent?.trim()||''}));
  const basis=[...root.querySelectorAll(':scope > .basis')].map(el=>el.textContent.trim());
  const rateHeading=[...root.querySelectorAll('h4')].find(el=>el.textContent.includes('적용 전력량요금표'));
  const rateParts=[];
  if(rateHeading){let n=rateHeading.nextElementSibling;while(n&&n.tagName!=='H4'&&!n.classList.contains('saving-condition-report')){rateParts.push(n.outerHTML);n=n.nextElementSibling;}}
  const conditions=root.querySelector('.saving-condition-report')?.innerHTML||'';
  const effectHeading=[...root.querySelectorAll('h4')].find(el=>el.textContent.includes('절감효과'));
  let effectRows=[];
  if(effectHeading){const table=effectHeading.nextElementSibling?.querySelector('table');if(table)effectRows=[...table.querySelectorAll('tbody tr')].map(tr=>[...tr.children].map(td=>td.textContent.trim()));}
  const basisDetailsNode=root.querySelector('details');
  const basisDetails=basisDetailsNode?[...basisDetailsNode.children].filter(el=>el.tagName!=='SUMMARY').map(el=>el.outerHTML).join(''):'';
  const equipmentNames=[...new Set([...root.querySelectorAll('.saving-equipment-title b')].map(el=>el.textContent.trim()).filter(Boolean))];
  const today=new Date().toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric'});
  const metricCards=metrics.map((m,i)=>`<div class="pr-metric ${i===0?'primary':''}"><span>${m.label}</span><strong>${m.value}</strong></div>`).join('');
  const effectCards=effectRows.map((r,i)=>`<article class="pr-result-card"><div class="pr-result-title"><b>${String(i+1).padStart(2,'0')} · ${r[0]||'설비'}</b><span>설비별 산출 결과</span></div><div class="pr-result-grid">${r.slice(1).map((v,j)=>`<div><small>${['기존 사용전력','변경 사용전력','산정기간 절감전력','절감률','산정기간 절감금액'][j]||`항목 ${j+1}`}</small><strong>${v}</strong></div>`).join('')}</div></article>`).join('');
  const overviewRows=[
    ['검토 목적','운전조건 변경에 따른 전력사용량 및 전기요금 절감 가능성 검토'],
    ['검토 대상',equipmentNames.length?equipmentNames.join(', '):'입력된 설비 정보 확인 필요'],
    ['검토 기간',basisDetails.match(/\d{4}-\d{2}-\d{2}\s*~\s*\d{4}-\d{2}-\d{2}/)?.[0]||'설비별 산정기간 참조'],
    ['적용 계약종별',basis[0]?.match(/계약종별\s*:\s*([^\n]+)/)?.[1]||'입력값 참조'],
    ['산정 방법','설비별 부하·대수·가동시간·운전일수 및 시간대별 요금단가 적용'],
    ['검토 장소 / 작성자','입력 정보 없음 (현장 확인 후 기재)']
  ];
  const overview=overviewRows.map(([k,v])=>`<tr><th>${k}</th><td>${v}</td></tr>`).join('');
  return `<div class="professional-saving-report">
    <header class="pr-header"><div class="pr-brand">ELECTRICAL TOOLBOX <span>KEC EDITION</span></div><div class="pr-doc-type">TECHNICAL REVIEW REPORT</div><h1>전력절감 검토 보고서</h1><p>설비 운전조건 개선에 따른 전력사용량 및 전기요금 절감 검토</p><div class="pr-header-meta"><span>작성일 ${today}</span><span>문서구분 사전 기술검토</span></div></header>
    <section class="pr-executive"><div class="pr-section-kicker">EXECUTIVE SUMMARY</div><h2>검토 결과 요약</h2><div class="pr-metrics">${metricCards}</div><p>본 보고서는 입력된 설비 정격·부하율·운전조건·운전일수 및 적용 요금표를 기준으로 산정한 검토 결과입니다. 실제 절감 실적은 현장 계측값과 운전 이력으로 확인해야 합니다.</p></section>
    <section class="pr-section pr-overview-section"><div class="pr-section-title"><span>01</span><div><h2>검토 개요</h2><p>검토 대상과 목적, 적용 기간 및 산정 방법</p></div></div><table class="pr-overview"><tbody>${overview}</tbody></table></section>
    <section class="pr-section"><div class="pr-section-title"><span>02</span><div><h2>기존·개선 운전조건 비교</h2><p>설비별 기존 조건과 변경 조건, 적용 운전시간</p></div></div><div class="pr-condition-content">${conditions||'<p>설비별 운전조건 자료가 없습니다.</p>'}</div></section>
    <section class="pr-section"><div class="pr-section-title"><span>03</span><div><h2>적용 요금 및 산정 기준</h2><p>계약종별, 요금표 시행일, 계절·시간대별 적용 단가</p></div></div><div class="pr-rate-content">${rateParts.join('')||'<p>적용 요금표 자료가 없습니다.</p>'}</div>${basis[1]?`<div class="pr-note"><b>운전일 및 할인 적용 기준</b><p>${basis[1]}</p></div>`:''}</section>
    <section class="pr-section"><div class="pr-section-title"><span>04</span><div><h2>설비별 절감 성과</h2><p>기존 사용량과 변경 사용량의 차이를 기준으로 산출</p></div></div><div class="pr-result-list">${effectCards||'<p>설비별 절감 결과가 없습니다.</p>'}</div></section>
    <section class="pr-section"><div class="pr-section-title"><span>05</span><div><h2>계산 근거 및 산출 방법</h2><p>산정식과 설비별 적용 조건</p></div></div><div class="pr-basis-content">${basisDetails||'<p>상세 계산근거가 없습니다.</p>'}</div></section>
    <section class="pr-section pr-conclusion"><div class="pr-section-title"><span>06</span><div><h2>종합 검토 의견 및 후속 확인</h2><p>산출 결과의 적용 범위와 현장 확인 사항</p></div></div><ol><li>본 결과는 입력된 운전조건 및 요금단가를 적용한 사전 검토값이며, 실제 청구요금 또는 확정 절감액을 보증하지 않습니다.</li><li>개선 운전조건 적용 전 모터·인버터의 허용 운전범위, 최소 주파수, 냉각 성능 및 공정 요구량을 확인해야 합니다.</li><li>적용 후에는 전력량계 또는 인버터 모니터링 값으로 운전 주파수별 유효전력(kW)과 운전시간을 측정해 절감효과를 재검증해야 합니다.</li><li>공정 수질·처리량·DO 등 운전 품질에 영향이 없는지 확인하고, 이상 발생 시 기존 운전조건으로 복귀할 수 있도록 관리해야 합니다.</li></ol><div class="pr-signoff"><div><span>작성</span><b>　　　　　　　　　</b></div><div><span>검토</span><b>　　　　　　　　　</b></div><div><span>승인</span><b>　　　　　　　　　</b></div></div></section>
    <footer class="pr-footer"><b>전기 실무 Toolbox · 전력절감 검토 보고서</b><span>본 문서는 입력 자료에 근거한 기술 검토용 산출물입니다.</span></footer>
  </div>`;
}
function prepareSavingPdfStage(entry){
  const stage=ensureSavingPrintStage();
  stage.className='saving-pdf-render-stage';
  stage.style.cssText='display:block!important;position:fixed!important;left:-12000px!important;top:0!important;width:794px!important;max-width:none!important;min-height:100px!important;z-index:-1!important;overflow:visible!important;background:#f5f7fb!important;color:#172033!important;pointer-events:none!important;';
  // Render the exact saved web report markup. Do not rebuild it into a second, different PDF template.
  stage.innerHTML=`<div id="savingPrintReport" class="card">${buildProfessionalSavingReport(entry)}</div>`;
  const report=$('savingPrintReport');
  if(!report) throw new Error('저장된 검토 결과를 찾을 수 없습니다. 보고서를 다시 생성해 주세요.');
  report.style.cssText='display:block!important;box-sizing:border-box!important;width:794px!important;max-width:794px!important;min-width:0!important;margin:0!important;padding:22px!important;background:#fff!important;color:#172033!important;border:1px solid #d9e0ea!important;border-radius:14px!important;box-shadow:none!important;overflow:visible!important;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif!important;';
  report.querySelectorAll('*').forEach(el=>{el.style.boxSizing='border-box';el.style.maxWidth='100%';el.style.minWidth='0';el.style.overflowWrap='anywhere';});
  report.querySelectorAll('.table-wrap').forEach(el=>{el.style.width='100%';el.style.maxWidth='100%';el.style.overflow='visible';});
  report.querySelectorAll('table').forEach(el=>{el.style.width='100%';el.style.maxWidth='100%';el.style.minWidth='0';el.style.tableLayout='fixed';el.style.borderCollapse='collapse';});
  report.querySelectorAll('th,td').forEach(el=>{el.style.whiteSpace='normal';el.style.wordBreak='break-word';el.style.overflowWrap='anywhere';});
  report.querySelectorAll('.saving-report-summary').forEach(el=>{el.style.display='grid';el.style.gridTemplateColumns='repeat(2,minmax(0,1fr))';el.style.gap='10px';});
  const firstMetric=report.querySelector('.saving-report-summary>div:first-child');
  if(firstMetric){firstMetric.style.gridColumn='1/-1';firstMetric.style.background='#eff6ff';firstMetric.style.borderColor='#bfdbfe';}
  report.querySelectorAll('.saving-equipment-report,.saving-period-card,.saving-condition-grid,.basis,table tr').forEach(el=>{el.style.breakInside='avoid';el.style.pageBreakInside='avoid';});
  void report.offsetHeight;
  const overflowWidth=report.scrollWidth-report.clientWidth;
  if(overflowWidth>2) throw new Error(`보고서 가로 폭 초과(${overflowWidth}px)가 감지되어 PDF 생성을 중단했습니다.`);
  return {stage,report};
}
function openSavingPdfBlob(blob,entry,popup){
  const url=URL.createObjectURL(blob);
  if(popup&&!popup.closed){popup.location.href=url;}else{
    const link=document.createElement('a');link.href=url;link.download=savingPdfFileName(entry);link.rel='noopener';document.body.appendChild(link);link.click();link.remove();
  }
  window.setTimeout(()=>URL.revokeObjectURL(url),30*60*1000);
}
async function generateSavingPdf(entry,popup){
  const html2canvasFn=window.html2canvas;
  const JsPDF=window.jspdf?.jsPDF;
  if(typeof html2canvasFn!=='function'||typeof JsPDF!=='function'){
    throw new Error('PDF 변환 모듈을 불러오지 못했습니다. 페이지를 새로고침한 뒤 인터넷 연결을 확인해 주세요.');
  }
  const {report}=prepareSavingPdfStage(entry);
  // A4 portrait, 794px content width. Split the report into normal A4 pages;
  // never create a single extremely tall PDF page (iOS Safari preview can hang on it).
  const contentWidthPx=794;
  const contentHeightPx=Math.ceil(Math.max(report.scrollHeight,report.getBoundingClientRect().height));
  const pageSlicePx=1048; // 277mm content height at 96dpi; 10mm top/bottom margins
  if(!Number.isFinite(contentHeightPx)||contentHeightPx<100||contentHeightPx>60000){
    throw new Error(`보고서 길이(${contentHeightPx}px)를 확인할 수 없습니다. 보고서 내용을 확인해 주세요.`);
  }
  const pageCount=Math.ceil(contentHeightPx/pageSlicePx);
  if(pageCount<1||pageCount>60) throw new Error(`보고서가 ${pageCount}페이지로 예상되어 PDF 생성 한도를 초과했습니다.`);
  const pdf=new JsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});
  const pxToMm=210/contentWidthPx;
  for(let page=0;page<pageCount;page++){
    const top=page*pageSlicePx;
    const currentHeight=Math.min(pageSlicePx,contentHeightPx-top);
    let canvas=null;
    try{
      canvas=await html2canvasFn(report,{
        scale:1,
        x:0,
        y:top,
        width:contentWidthPx,
        height:currentHeight,
        windowWidth:contentWidthPx,
        windowHeight:Math.max(contentHeightPx, pageSlicePx),
        scrollX:0,
        scrollY:0,
        useCORS:true,
        allowTaint:false,
        backgroundColor:'#ffffff',
        logging:false,
        imageTimeout:8000
      });
      if(!canvas||canvas.width!==contentWidthPx||canvas.height<1) throw new Error(`${page+1}페이지 화면 변환에 실패했습니다.`);
      const imageData=canvas.toDataURL('image/jpeg',0.88);
      const imageHeightMm=currentHeight*pxToMm;
      if(page>0) pdf.addPage('a4','portrait');
      pdf.addImage(imageData,'JPEG',0,10,210,Math.min(277,imageHeightMm),`report-page-${page+1}`,'FAST');
    }finally{
      if(canvas){canvas.width=1;canvas.height=1;canvas=null;}
    }
    // Yield to Safari between pages to release temporary canvas memory.
    await new Promise(resolve=>window.setTimeout(resolve,40));
  }
  const actualPages=pdf.internal.getNumberOfPages();
  const pageWidth=pdf.internal.pageSize.getWidth();
  const pageHeight=pdf.internal.pageSize.getHeight();
  if(actualPages!==pageCount||Math.abs(pageWidth-210)>0.5||Math.abs(pageHeight-297)>0.5){
    throw new Error('PDF A4 페이지 구성 검증에 실패했습니다. 파일을 열지 않았습니다.');
  }
  const blob=pdf.output('blob');
  if(!(blob instanceof Blob)||blob.size<3000) throw new Error('PDF 파일 검증에 실패했습니다. 생성 결과를 저장하지 않았습니다.');
  const signature=await blob.slice(0,5).text();
  if(signature!=='%PDF-') throw new Error('PDF 파일 서명 검증에 실패했습니다.');
  openSavingPdfBlob(blob,entry,popup);
  return blob;
}
function printSavingArchiveEntry(entry){
  if(!entry?.html) return alert('보관된 보고서 내용을 찾을 수 없습니다.');
  // Open a browsing context synchronously while the original tap is still active (iOS popup policy).
  let popup=null;
  try{popup=window.open('about:blank','_blank');}catch(_){popup=null;}
  if(popup){
    try{popup.document.title='PDF 보고서 생성 중';popup.document.body.innerHTML='<p style="font:16px -apple-system,sans-serif;padding:24px">PDF 보고서를 생성하고 있습니다. 잠시만 기다려 주세요.</p>';}catch(_){}
  }
  generateSavingPdf(entry,popup).catch(error=>{
    if(popup&&!popup.closed) popup.close();
    console.error('Saving PDF generation failed:',error);
    alert(`PDF 생성 실패: ${error.message}\n\n다시 시도하거나 Safari의 공유 메뉴에서 프린트를 이용해 PDF로 저장해 주세요.`);
  }).finally(()=>{
    const stage=$('savingPrintStage');
    if(stage){stage.innerHTML='';stage.className='';}
  });
}

function printSavingReport(){
  const snapshot=savingRecordSnapshot();
  if(!snapshot) return alert('먼저 전력절감 검토 결과를 산출해 주세요.');
  const entry={...snapshot,id:'temporary-pdf',savedAt:new Date().toLocaleString('ko-KR')};
  printSavingArchiveEntry(entry);
}
function printArchivedSavingReport(id){
  const entry=readSavingArchive().find(x=>x.id===id);
  if(!entry) return alert('보관된 보고서를 찾을 수 없습니다.');
  printSavingArchiveEntry(entry);
}
function deleteSavingArchive(id){
  const items=readSavingArchive();
  const entry=items.find(x=>x.id===id);
  if(!entry) return;
  if(!confirm(`'${entry.title||'전력절감 검토 보고서'}' 보관 자료를 삭제할까요?`)) return;
  writeSavingArchive(items.filter(x=>x.id!==id));
  if(activeSavingRecordId===id)activeSavingRecordId=null;
  if(String(selectedSavingArchiveId)===String(id))selectedSavingArchiveId=null;
  renderSavingArchive();
}

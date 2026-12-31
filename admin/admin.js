document.addEventListener("DOMContentLoaded", function() {
   request(`${server}/users/isAdmin`, {
      method: "GET",
   }).then(response => {
      if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
      return response.json();
   }).then(res => {
      if (!res.success) {
         alert("권한이 없습니다");
         window.history.back();
         return;
      } else showPage();
   }).catch(e => {
      alert("권한이 없습니다");
      window.history.back();
      return;
   });
});

function showPage() {
   document.getElementById("admin").style.display = "block";
   setUserCnt();
   setTkfmSummary();
   setRemoveCnt();
   initRecalcPicker();
}

function setRemoveCnt() {
   request(`${server}/comps/getRemoveCnt`, {
      method: "GET",
   }).then(response => {
      if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
      return response.json();
   }).then(res => {
      if (!res.success) return alert(res.msg);
      document.getElementById("removeCnt").innerText = res.data;
   }).catch(e => {});
}

function setUserCnt() {
   request(`${server}/users/getCnt`, {
      method: "GET",
      includeJwtToken: false,
   }).then(response => {
      if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
      return response.json();
   }).then(res => {
      if (!res.success) return alert(res.msg);
      document.getElementById("userCnt").innerText = res.data;
   }).catch(e => {});
}

// 텐카푸마 디펜스: 게임 계정 수와 최근 30게임 (서버에서 관리자 권한 확인)
function setTkfmSummary() {
   request(`${server}/tkfm/admin/summary`, {
      method: "GET",
   }).then(response => {
      if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
      return response.json();
   }).then(res => {
      if (!res.success) return alert(res.msg);
      const d = res.data;
      document.getElementById("tkfmUsers").innerText = d.users;
      document.getElementById("tkfmRanked").innerText = d.ranked;
      document.getElementById("tkfmWeek").innerText = d.weekPlayers;
      const table = document.getElementById("tkfmGames");
      table.replaceChildren();
      const row = (cells, head) => {
         const tr = document.createElement("tr");
         cells.forEach((c, i) => {
            const td = document.createElement(head ? "th" : "td");
            td.textContent = c; // 닉네임은 유저가 정한 글자라 그대로 넣지 않고 글자로만
            td.style.padding = "0.2rem 0.4rem";
            td.style.borderBottom = "1px solid rgba(255,255,255,0.15)";
            td.style.textAlign = i >= 2 && i <= 3 ? "right" : "left";
            tr.appendChild(td);
         });
         table.appendChild(tr);
      };
      row(["시각", "닉네임", "라운드", "처치", "버전"], true);
      const fmt = t => new Date(t).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
      if (!d.games.length) row(["기록 없음", "", "", "", ""]);
      d.games.forEach(g => row([fmt(g.t), g.name, g.round, Number(g.kills).toLocaleString(), (g.v || "-") + (g.off ? " (오프라인)" : "")]));
   }).catch(e => {});
}

function initPW() {
   request(`${server}/users/initPassword/${document.getElementById("initPW").value}`, {
      method: "PUT",
   }).then(response => {
      if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
      return response.json();
   }).then(res => {
      if (!res.success) return alert(res.msg);
      return alert("성공");
   }).catch(e => {});
}

function removeInvalid() {
   request(`${server}/comps/removeInvalid`, {
      method: "DELETE",
   }).then(response => {
      if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
      return response.json();
   }).then(res => {
      if (!res.success) return alert(res.msg);
      return alert("성공");
   }).catch(e => {});
}

function refreshData() {
   request(`${server}/comps/refreshData`, {
      method: "GET",
   }).then(response => {
      if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
      return response.json();
   }).then(res => {
      if (!res.success) return alert(res.msg);
      return alert("성공");
   }).catch(e => {});
}

function addTag() {
   const tagName = document.getElementById("addTag").value
   const formData = new FormData();
   formData.append("tag", tagName);
   request(`${server}/tags/add`, {
      method: "POST",
      body: formData
   }).then(response => {
      if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
      return response.json();
   }).then(res => {
      if (!res.success) return alert(res.msg);
      return alert("성공");
   }).catch(e => {});
}

function delTag() {
   const tagName = document.getElementById("delTag").value
   const formData = new FormData();
   formData.append("tag", tagName);
   request(`${server}/tags/delete`, {
      method: "DELETE",
      body: formData
   }).then(response => {
      if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
      return response.json();
   }).then(res => {
      if (!res.success) return alert(res.msg);
      return alert("성공");
   }).catch(e => {});
}

// ===== ELV 일괄 갱신 =====
const ELV_BULK_CHUNK = 100; // 서버로 한 번에 보낼 개수
const dataUrls = [
   "raw.githubusercontent.com",
   "raw.gitmirror.com",
   "raw.bgithub.xyz",
   "raw.fastgit.org",
   "raw.staticdn.net"
];
const dataOwner = 'inittt', dataRepo = 'tenkaassist_data', dataPath = 'data/data.json';
let elvBulkRunning = false, elvBulkStop = false, elvBulkState = null;

async function fetchJsonFromGitHub(_url, _owner, _repo, _branch, _filePath) {
   if (!_url) return null;
   const url = `https://${_url}/${_owner}/${_repo}/${_branch}/${_filePath}`;
   try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Network response was not ok');
      const buffer = await response.arrayBuffer();
      const decompressed = pako.inflate(new Uint8Array(buffer));
      return JSON.parse(new TextDecoder().decode(decompressed));
   } catch (error) {
      console.error('Error fetching JSON:', error);
      return null;
   }
}

// 미러를 순서대로 시도
async function loadAllComps() {
   for (const u of dataUrls) {
      const data = await fetchJsonFromGitHub(u, dataOwner, dataRepo, 'main', dataPath);
      if (data && data.length) return data;
   }
   return null;
}

const ELV_BULK_REST_MS = 1000; // 청크 전송 후 쉬는 시간
const elvSleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
async function sendElvChunk(items) {
   const formData = new FormData();
   for (const it of items) {
      formData.append("compIds", it.compId);
      formData.append("compstrs", it.compstr);
      formData.append("dmgElvs", it.dmgElv);
      formData.append("elvs", it.elv);
   }

   try {
      const response = await request(`${server}/comps/setPowerEAutoBulk`, {
         method: "POST",
         body: formData
      });
      if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
      const res = await response.json();
      if (!res.success) { console.log("일괄 저장 실패", res.msg); return 0; }
      return res.data;
   } catch (e) {
      console.log("일괄 저장 오류", e);
      return 0;
   }
}

function stopElvBulk() {
   if (elvBulkRunning) elvBulkStop = true;
}

async function runElvBulk(onlyMissing = false) {
   if (elvBulkRunning) return;

   // 같은 모드로 중지된 진행이 있을 때만 이어서 할지 묻기
   let resume = false;
   if (elvBulkState && elvBulkState.onlyMissing === onlyMissing
       && elvBulkState.nextIdx < elvBulkState.targets.length) {
      resume = confirm(
         `이전 진행(${elvBulkState.nextIdx} / ${elvBulkState.targets.length})에서 이어서 할까요?\n` +
         `취소를 누르면 처음부터 시작합니다.`
      );
   }

   elvBulkRunning = true;
   elvBulkStop = false;
   const btns = [document.getElementById("elvBulkBtn"), document.getElementById("elvMissingBtn")];
   const status = document.getElementById("elvBulkStatus");
   btns.forEach(b => b.disabled = true);

   try {
      if (!resume) {
         status.innerText = "데이터 로드 중...";
         const data = await loadAllComps();
         if (!data) { status.innerText = "데이터 로드 실패"; return; }

         const targets = data.filter(c =>
            c.description && c.description.length > 10 && (!onlyMissing || isElvMissing(c))
         );
         if (targets.length === 0) { status.innerText = "갱신할 조합이 없습니다"; return; }

         // 대상 개수를 보고 진행 여부 결정
         const label = onlyMissing ? "ELV가 없는 조합" : "모든 조합";
         if (!confirm(`${label} ${targets.length}개의 ELV 최적 데미지를 계산해서 저장합니다. 진행할까요?`)) {
            status.innerText = "";
            return;
         }
         elvBulkState = { onlyMissing, targets, nextIdx: 0, queued: 0, updated: 0, failed: 0 };
      }

      const st = elvBulkState;
      const targets = st.targets;
      const bondList = [5, 5, 5, 5, 5];
      const buffer = [];
      const startIdx = st.nextIdx;
      const startAt = performance.now();

      while (st.nextIdx < targets.length) {
         if (elvBulkStop) break;

         const c = targets[st.nextIdx];
         let interrupted = false;

         try {
            const ids = String(c.compstr).trim().split(/\s+/).map(Number);
            const result = await findBestElvFor(ids, c.description, bondList, () => elvBulkStop);

            if (!result && elvBulkStop) {
               interrupted = true;
            } else if (result && result.dmg > 0) {
               const elvStr = result.codes.join("");
               if (result.dmg !== (c.dmgElv ?? 0) || elvStr !== c.elv) {
                  buffer.push({ compId: c.id, compstr: c.compstr, dmgElv: result.dmg, elv: elvStr });
                  st.queued++;
               }
            }
         } catch (e) {
            st.failed++;
            console.log(`조합 ${c.id} 계산 실패`, e);
         }

         if (interrupted) break;
         st.nextIdx++;

         if (buffer.length >= ELV_BULK_CHUNK) {
            st.updated += await sendElvChunk(buffer.splice(0));
            await elvSleep(ELV_BULK_REST_MS);
         }

         const processed = st.nextIdx - startIdx;
         const elapsed = (performance.now() - startAt) / 1000;
         const eta = Math.ceil(elapsed / processed * (targets.length - st.nextIdx));
         status.innerText = `${st.nextIdx} / ${targets.length} 계산 · 전송 ${st.queued} · 저장 ${st.updated} · 실패 ${st.failed} · 남은 시간 약 ${eta}초`;
      }

      if (buffer.length) st.updated += await sendElvChunk(buffer.splice(0));

      const finished = st.nextIdx >= targets.length;
      status.innerText = `${finished ? "완료" : "중지됨"} : ${st.nextIdx} / ${targets.length} 계산 · 전송 ${st.queued} · 저장 ${st.updated} · 실패 ${st.failed}`;
      if (finished) elvBulkState = null;
   } finally {
      hitAll = true;
      elvBulkRunning = false;
      btns.forEach(b => b.disabled = false);
   }
}

// ===== 허용되지 않는 조합 삭제 =====
const INVALID_DEL_REST_MS = 500; // 삭제 요청 사이 쉬는 시간
let invalidComps = [];
let invalidRunning = false;

// 1단계: 검사 (삭제하지 않고 목록만 표시)
async function checkInvalidComps() {
   if (invalidRunning) return;
   invalidRunning = true;
   const status = document.getElementById("invalidStatus");
   const list = document.getElementById("invalidList");
   list.innerHTML = "";
   invalidComps = [];

   try {
      status.innerText = "데이터 로드 중...";
      const data = await loadAllComps();
      if (!data) { status.innerText = "데이터 로드 실패"; return; }

      let errored = 0;
      for (const c of data) {
         const ids = String(c.compstr).trim().split(/\s+/).map(Number);
         try {
            const reason = getCompInvalidReason(ids);
            if (reason !== null) invalidComps.push({ id: c.id, name: c.name, compstr: c.compstr, reason });
         } catch (e) {
            errored++;   // 판단 자체가 실패한 조합은 삭제 대상에서 제외
            console.log(`조합 ${c.id} 검사 실패`, e);
         }
      }

      // 조합 이름은 사용자 입력이라 innerHTML 대신 textContent로 표시
      for (const c of invalidComps) {
         const row = document.createElement("div");
         row.textContent = `#${c.id} ${c.name} [${c.compstr}] : ${c.reason}`;
         list.appendChild(row);
      }
      status.innerText = `전체 ${data.length}개 중 삭제 대상 ${invalidComps.length}개` +
         (errored ? ` · 검사 실패 ${errored}개(제외됨)` : "");
   } finally {
      invalidRunning = false;
   }
}

// 2단계: 검사 결과를 하나씩 삭제
async function deleteInvalidComps() {
   if (invalidRunning) return;
   if (!invalidComps.length) return alert("먼저 검사를 실행하세요");
   if (!confirm(`${invalidComps.length}개 조합을 삭제합니다. 되돌릴 수 없습니다. 진행할까요?`)) return;

   invalidRunning = true;
   const status = document.getElementById("invalidStatus");
   const checkBtn = document.getElementById("invalidCheckBtn");
   const delBtn = document.getElementById("invalidDelBtn");
   checkBtn.disabled = delBtn.disabled = true;

   let ok = 0, fail = 0;
   try {
      for (let i = 0; i < invalidComps.length; i++) {
         const c = invalidComps[i];
         try {
            const response = await request(`${server}/comps/remove/${c.id}`, { method: "DELETE" });
            if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
            const res = await response.json();
            if (res.success) ok++;
            else { fail++; console.log(`조합 ${c.id} 삭제 실패`, res.msg); }
         } catch (e) {
            fail++;
            console.log(`조합 ${c.id} 삭제 오류`, e);
         }
         status.innerText = `${i + 1} / ${invalidComps.length} 처리 · 성공 ${ok} · 실패 ${fail}`;
         await elvSleep(INVALID_DEL_REST_MS);
      }
      status.innerText = `완료 : 성공 ${ok} · 실패 ${fail}`;
      invalidComps = [];
      document.getElementById("invalidList").innerHTML = "";
   } finally {
      invalidRunning = false;
      checkBtn.disabled = delBtn.disabled = false;
   }
}

// ELV 누락분 대상인지:
// 5구 기록이 있어(dmg5 > 0) 5구 기준 계산이 가능한데, elv가 없거나 형식이 틀렸거나 dmgElv가 0 이하인 조합
function isElvMissing(c) {
   if (!(c.dmg5 > 0)) return false;
   const validElv = typeof c.elv === "string" && /^[1-3]{20}$/.test(c.elv);
   return !validElv || !(c.dmgElv > 0);
}
// ===== 선택 캐릭터 포함 조합 데미지 재계산 =====
// 1) 대상 조합은 GitHub 스냅샷(data.json)에서 고르고, 먼저 스냅샷 값으로 계산해 본다. (서버 요청 없음)
// 2) 스냅샷 기준으로 달라 보이는 조합만 서버에서 최신 값을 받아(/comps/get) 다시 계산하고, 그래도 다르면 저장한다.
//    → 바뀔 게 없는 조합에는 요청을 보내지 않고, 오래된 스냅샷 커맨드로 덮어쓰는 일도 없다.
// 저장 규칙은 조합 페이지(comp.js)와 같은 엔드포인트를 쓴다.
//   5구 : 저장된 dmg5 > 0 인 조합만, 계산값이 다르면 setPower5Auto
//   1구 : 계산값이 높으면 setPower1Auto ("낮아진 경우도 반영" 체크 시 낮아져도 저장)
// 계산 결과가 0이면(커맨드가 13턴을 못 채움) 저장하지 않고 로그에만 남긴다.
// 서버 요청(조회·저장)마다 입력한 딜레이(ms)만큼 쉰다.
const recalcSelected = [];
const recalcFmt = (n) => (Number(n) || 0).toLocaleString();
let recalcRunning = false, recalcStop = false, recalcSnapshot = null;

function initRecalcPicker() {
   const input = document.getElementById("recalcSearch");
   input.addEventListener("input", () => renderRecalcCharList(input.value));
   renderRecalcCharList("");
   renderRecalcSelected();
}

function recalcTile(ch, onclick, checked) {
   return `
      <div class="character" onclick="${onclick}" style="margin:0.2rem; cursor:pointer;">
         <div style="position:relative; padding:0.2rem;">
            <img src="${address}/images/${img(ch.id)}" class="img z-1" alt="">
            <img src="${address}/images/icons/ro_${ch.role}.webp" class="el-icon z-2">
            ${checked ? `<img src="${address}/images/checkmark.png" class="chked z-3" style="display:block">` : ""}
            <div class="element${ch.element} ch_img ch_border z-4"></div>
         </div>
         <div class="text-mini">${ch.name}</div>
      </div>`;
}

function renderRecalcCharList(search) {
   search = fixName((search || "").trim());
   const list = chJSON.data.filter(ch =>
      ch.ok && !isAny(ch.id) &&
      (search === "" || ch.name.includes(search) || ch.fullname.includes(search))
   );
   document.getElementById("recalcCharList").innerHTML =
      list.map(ch => recalcTile(ch, `toggleRecalcChar(${ch.id})`, recalcSelected.includes(ch.id))).join("");
}

function renderRecalcSelected() {
   const box = document.getElementById("recalcSelected");
   box.innerHTML = recalcSelected.length
      ? recalcSelected.map(id => recalcTile(getCharacter(id), `toggleRecalcChar(${id})`, false)).join("")
      : `<span style="opacity:0.6;">없음</span>`;
}

function toggleRecalcChar(id) {
   if (recalcRunning) return;
   const i = recalcSelected.indexOf(id);
   if (i >= 0) recalcSelected.splice(i, 1);
   else recalcSelected.push(id);
   renderRecalcCharList(document.getElementById("recalcSearch").value);
   renderRecalcSelected();
}

function clearRecalcSelection() {
   if (recalcRunning) return;
   recalcSelected.length = 0;
   renderRecalcCharList(document.getElementById("recalcSearch").value);
   renderRecalcSelected();
}

function stopRecalc() {
   if (recalcRunning) recalcStop = true;
}

function recalcLog(text) {
   const row = document.createElement("div");
   row.textContent = text; // 조합 이름은 사용자 입력이라 textContent 사용
   document.getElementById("recalcLog").appendChild(row);
}

// 요청 사이 딜레이. 중지 버튼을 누르면 바로 깨어난다.
async function recalcWait(ms) {
   const end = performance.now() + ms;
   while (!recalcStop && performance.now() < end) await elvSleep(Math.min(100, end - performance.now()));
}

async function fetchCompFresh(id) {
   const response = await request(`${server}/comps/get/${id}`, { method: "GET", includeJwtToken: false });
   if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
   const res = await response.json();
   if (!res.success) throw new Error(res.msg || "조합 조회 실패");
   return res.data;
}

async function postRecalc(path, fields) {
   const formData = new FormData();
   for (const [k, v] of Object.entries(fields)) formData.append(k, v);
   try {
      const response = await request(`${server}/comps/${path}`, {
         method: "POST",
         includeJwtToken: false,
         body: formData
      });
      if (!response.ok) throw new Error('네트워크 응답이 올바르지 않습니다.');
      const res = await response.json();
      if (res && res.success === false) { console.log(`${path} 실패`, res.msg); return false; }
      return true;
   } catch (e) {
      console.log(`${path} 오류`, e);
      return false;
   }
}

// comp.js 와 같은 방식으로 계산
function recalcFixed(ids, description, bonds) {
   hitAll = true;
   const cmd = setCommandCustom(ids, description, bonds);
   return autoCalc(ids, cmd, bonds, -1, null);
}

// 조합 하나(c)의 변경 내용 계산. 서버 요청 없음.
function recalcCompute(c, opt) {
   const changes = [], zeros = [];
   const desc = c.description;
   if (!desc || desc.length <= 10) return { changes, zeros };
   const ids = String(c.compstr).trim().split(/\s+/).map(Number);

   if (opt.do5 && Number(c.dmg5) > 0) {
      const v = recalcFixed(ids, desc, [5, 5, 5, 5, 5]);
      if (v <= 0) zeros.push(`5구 계산 결과 0 (기존 ${recalcFmt(c.dmg5)})`);
      else if (v !== Number(c.dmg5))
         changes.push({ text: `5구 ${recalcFmt(c.dmg5)} → ${recalcFmt(v)}`, path: "setPower5Auto", fields: { compId: c.id, dmg13: v } });
   }
   if (opt.do1) {
      const old1 = Number(c.dmg1) || 0;
      const v = recalcFixed(ids, desc, [1, 1, 1, 1, 1]);
      if (v <= 0) { if (old1 > 0) zeros.push(`1구 계산 결과 0 (기존 ${recalcFmt(old1)})`); }
      else if (v > old1 || (opt.allow1Down && v < old1))
         changes.push({ text: `1구 ${recalcFmt(old1)} → ${recalcFmt(v)}`, path: "setPower1Auto", fields: { compId: c.id, dmg13: v } });
   }
   hitAll = true;
   return { changes, zeros };
}

async function runRecalc() {
   if (recalcRunning) return;
   if (recalcSelected.length === 0) return alert("캐릭터를 1개 이상 선택하세요");

   const opt = {
      do5: document.getElementById("recalcDmg5").checked,
      do1: document.getElementById("recalcDmg1").checked,
      allow1Down: document.getElementById("recalcDmg1Down").checked,
   };
   const dryRun = document.getElementById("recalcDryRun").checked;
   const delay = Math.max(0, Number(document.getElementById("recalcDelay").value) || 0);
   const matchAll = document.querySelector('input[name="recalcMatch"]:checked').value === "all";
   if (!opt.do5 && !opt.do1) return alert("갱신할 항목(5구/1구)을 하나 이상 선택하세요");

   const status = document.getElementById("recalcStatus");
   const btn = document.getElementById("recalcBtn");
   document.getElementById("recalcLog").innerHTML = "";
   recalcRunning = true;
   recalcStop = false;
   btn.disabled = true;

   try {
      status.innerText = "데이터 로드 중...";
      if (!recalcSnapshot) recalcSnapshot = await loadAllComps();
      if (!recalcSnapshot) { status.innerText = "데이터 로드 실패"; return; }

      const sel = recalcSelected.slice();
      const targets = recalcSnapshot.filter(c => {
         if (!c.description || c.description.length <= 10) return false;
         const ids = String(c.compstr).trim().split(/\s+/).map(Number);
         return matchAll ? sel.every(id => ids.includes(id)) : sel.some(id => ids.includes(id));
      });
      if (targets.length === 0) { status.innerText = "대상 조합이 없습니다"; return; }

      // 1단계: 스냅샷으로 계산 (서버 요청 없음)
      const suspects = [];
      for (let i = 0; i < targets.length; i++) {
         if (recalcStop) break;
         try {
            const r = recalcCompute(targets[i], opt);
            if (r.changes.length || r.zeros.length) suspects.push(targets[i]);
         } catch (e) {
            suspects.push(targets[i]);   // 계산이 실패한 조합도 최신 값으로 다시 확인
         }
         if (i % 20 === 19) {
            status.innerText = `스냅샷 계산 중 ${i + 1} / ${targets.length} · 확인 필요 ${suspects.length}`;
            await elvSleep(0);
         }
      }
      if (recalcStop) { status.innerText = "중지됨 (서버 요청 없음)"; return; }
      if (suspects.length === 0) { status.innerText = `대상 ${targets.length}개 모두 저장된 값과 같습니다`; return; }

      const names = sel.map(id => getCharacter(id).name).join(", ");
      const fields = [opt.do5 && "5구", opt.do1 && "1구"].filter(Boolean).join("/");
      // 조회 1번 + 저장 최대 2번이라 요청 수 기준 대략적인 최대 소요 시간
      const maxSec = Math.ceil(suspects.length * (dryRun ? 1 : 3) * delay / 1000);
      if (!confirm(
         `[${names}] ${matchAll ? "모두" : "하나라도"} 포함된 조합 ${targets.length}개 중 ` +
         `${fields} 데미지가 달라 보이는 조합이 ${suspects.length}개입니다.\n` +
         `서버에서 최신 값을 받아 다시 확인하고 ${dryRun ? "로그만 남깁니다(미리보기)" : "다르면 저장합니다"}.\n` +
         `요청 간격 ${delay}ms · 최대 약 ${maxSec}초. 진행할까요?`)) {
         status.innerText = "";
         return;
      }

      // 2단계: 달라 보이는 조합만 최신 값으로 다시 계산하고 저장
      let done = 0, changedComps = 0, saved = 0, saveFail = 0, failed = 0, zero = 0, reqs = 0;
      for (const t of suspects) {
         if (recalcStop) break;
         try {
            const c = await fetchCompFresh(t.id);
            reqs++;
            await recalcWait(delay);
            const label = `#${c.id} ${c.name} [${c.compstr}]`;
            const { changes, zeros } = recalcCompute(c, opt);
            for (const z of zeros) { zero++; recalcLog(`${label} : ${z} (저장 안 함)`); }

            if (changes.length) {
               changedComps++;
               const results = [];
               for (const ch of changes) {
                  if (dryRun) { results.push(ch.text); continue; }
                  if (recalcStop) { results.push(`${ch.text} (중지로 저장 안 함)`); continue; }
                  const ok = await postRecalc(ch.path, ch.fields);
                  reqs++;
                  ok ? saved++ : saveFail++;
                  results.push(`${ch.text}${ok ? "" : " (저장 실패)"}`);
                  await recalcWait(delay);
               }
               recalcLog(`${label} : ${results.join(" · ")}`);
            }
         } catch (e) {
            failed++;
            console.log(`조합 ${t.id} 재계산 실패`, e);
            recalcLog(`#${t.id} : 처리 실패 (${e.message || e})`);
            await recalcWait(delay);
         } finally {
            hitAll = true;
         }
         done++;
         status.innerText = `${done} / ${suspects.length} 확인 · 변경 조합 ${changedComps} · 저장 ${saved} · 저장 실패 ${saveFail} · 계산0 ${zero} · 오류 ${failed} · 요청 ${reqs}`;
      }

      const finished = done >= suspects.length;
      status.innerText = `${finished ? "완료" : "중지됨"}${dryRun ? " (미리보기)" : ""} : 대상 ${targets.length} 중 ${done} / ${suspects.length} 확인 · 변경 조합 ${changedComps} · 저장 ${saved} · 저장 실패 ${saveFail} · 계산0 ${zero} · 오류 ${failed} · 요청 ${reqs}`;
      if (changedComps === 0 && finished) recalcLog("최신 값 기준으로 변경된 조합이 없습니다");
   } finally {
      hitAll = true;
      recalcRunning = false;
      btn.disabled = false;
   }
}
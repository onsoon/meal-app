// ===== 1. 학교 정보 (NEIS 학교기본정보에서 확인한 값) =====
const SCHOOL = {
  officeCode: "C10",      // 시도교육청코드: 부산광역시교육청
  schoolCode: "7150107",  // 행정표준코드: 부산중앙고등학교
};
const API_URL = "https://open.neis.go.kr/hub/mealServiceDietInfo";

// 식품 알레르기 번호 (식품의약품안전처 기준, NEIS 표기와 동일)
const ALLERGIES = {
  1: "난류", 2: "우유", 3: "메밀", 4: "땅콩", 5: "대두", 6: "밀", 7: "고등어", 8: "게", 9: "새우",
  10: "돼지고기", 11: "복숭아", 12: "토마토", 13: "아황산류", 14: "호두", 15: "닭고기",
  16: "쇠고기", 17: "오징어", 18: "조개류", 19: "잣",
};
const MEAL_EMOJI = { 조식: "🌅", 중식: "☀️", 석식: "🌙" };
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

// ===== 2. 상태 =====
let current = new Date();
const cache = {}; // 같은 날짜를 다시 부르지 않도록 저장
let myAllergies = JSON.parse(localStorage.getItem("myAllergies") || "[]");

const $ = (id) => document.getElementById(id);

// ===== 3. 날짜 도우미 =====
function toYMD(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}
function toInput(d) {
  const y = toYMD(d);
  return `${y.slice(0, 4)}-${y.slice(4, 6)}-${y.slice(6)}`;
}
function addDays(d, n) {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}
const sameDay = (a, b) => toYMD(a) === toYMD(b);

// ===== 4. 급식 불러오기 (NEIS → 실패하면 예시 데이터) =====
async function fetchMeals(ymd) {
  if ($("forceSample").checked) return { source: "sample", rows: makeSampleMeals(ymd) };
  if (cache[ymd]) return cache[ymd];

  const params = new URLSearchParams({
    Type: "json",
    pIndex: 1,
    pSize: 10,
    ATPT_OFCDC_SC_CODE: SCHOOL.officeCode,
    SD_SCHUL_CODE: SCHOOL.schoolCode,
    MLSV_YMD: ymd,
  });
  const key = localStorage.getItem("neisKey");
  if (key) params.set("KEY", key);
  else params.set("pSize", 5); // 인증키 없이 부르면 최대 5건까지만 받을 수 있어요

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${API_URL}?${params}`, { signal: controller.signal });
    clearTimeout(timer);
    const data = await res.json();

    let result;
    if (data.mealServiceDietInfo) {
      result = { source: "live", rows: data.mealServiceDietInfo[1].row };
    } else if (data.RESULT && data.RESULT.CODE === "INFO-200") {
      result = { source: "live", rows: [] }; // 진짜로 급식이 없는 날
    } else {
      throw new Error(data.RESULT ? data.RESULT.MESSAGE : "알 수 없는 응답");
    }
    cache[ymd] = result;
    return result;
  } catch (err) {
    console.warn("NEIS 조회 실패, 예시 데이터로 대체합니다:", err);
    return { source: "sample", rows: makeSampleMeals(ymd), error: err.message };
  }
}

// ===== 5. NEIS 메뉴 문자열 정리 =====
// 예: "돈까스&소스 (1.2.5.6.)" → { name: "돈까스&소스", allergies: [1,2,5,6] }
function parseDishes(text) {
  return text
    .split(/<br\s*\/?>/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/\(([\d.\s]+)\)\s*$/);
      const allergies = m ? m[1].split(".").map(Number).filter((n) => ALLERGIES[n]) : [];
      const name = s.replace(/\(([\d.\s]+)\)\s*$/, "").replace(/\*/g, "").trim();
      return { name, allergies };
    });
}
const lines = (text) => (text || "").split(/<br\s*\/?>/i).map((s) => s.trim()).filter(Boolean);

// ===== 6. 화면 그리기 =====
function renderWeek() {
  const start = addDays(current, -current.getDay()); // 그 주 일요일
  $("weekStrip").innerHTML = "";
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    const btn = document.createElement("button");
    btn.className = "day";
    if (i === 0) btn.classList.add("weekend", "sun");
    if (i === 6) btn.classList.add("weekend");
    if (sameDay(d, current)) btn.classList.add("active");
    if (sameDay(d, new Date())) btn.classList.add("today");
    btn.innerHTML = `<small>${WEEK[i]}</small><b>${d.getDate()}</b>`;
    btn.onclick = () => go(d);
    $("weekStrip").appendChild(btn);
  }
}

function renderAllergyPicker() {
  const box = $("allergyList");
  box.innerHTML = "";
  Object.entries(ALLERGIES).forEach(([num, name]) => {
    const n = Number(num);
    const label = document.createElement("label");
    label.className = myAllergies.includes(n) ? "on" : "";
    label.innerHTML = `<input type="checkbox" ${myAllergies.includes(n) ? "checked" : ""}/> ${name}`;
    label.querySelector("input").onchange = (e) => {
      myAllergies = e.target.checked ? [...myAllergies, n] : myAllergies.filter((x) => x !== n);
      localStorage.setItem("myAllergies", JSON.stringify(myAllergies));
      renderAllergyPicker();
      load();
    };
    box.appendChild(label);
  });
  $("myAllergyCount").textContent = myAllergies.length ? `(${myAllergies.length}개 선택)` : "";
}

function escapeHTML(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function renderMeals(result) {
  const box = $("meals");
  const badge = $("sourceBadge");
  if (result.source === "live") {
    badge.className = "badge live";
    badge.textContent = "🟢 NEIS 실시간 급식";
  } else {
    badge.className = "badge sample";
    badge.textContent = $("forceSample").checked ? "🟡 예시 데이터 (시연 모드)" : "🟡 예시 데이터 (NEIS 연결 안 됨)";
  }

  if (!result.rows.length) {
    const weekend = current.getDay() === 0 || current.getDay() === 6;
    box.innerHTML = `<div class="empty"><div class="emoji">${weekend ? "😴" : "🍽️"}</div>
      <p><b>${weekend ? "주말엔 급식이 없어요!" : "이 날은 급식 정보가 없어요."}</b><br/>방학, 공휴일이거나 아직 식단이 올라오지 않았을 수 있어요.</p></div>`;
    return;
  }

  const order = { 조식: 1, 중식: 2, 석식: 3 };
  box.innerHTML = result.rows
    .sort((a, b) => (order[a.MMEAL_SC_NM] || 9) - (order[b.MMEAL_SC_NM] || 9))
    .map((row) => {
      const dishes = parseDishes(row.DDISH_NM)
        .map((d) => {
          const hit = d.allergies.some((a) => myAllergies.includes(a));
          const tags = d.allergies
            .map((a) => `<span class="tag ${myAllergies.includes(a) ? "hit" : ""}">${ALLERGIES[a]}</span>`)
            .join("");
          return `<li class="${hit ? "warn" : ""}"><span>${escapeHTML(d.name)}</span><span class="tags">${tags}</span></li>`;
        })
        .join("");
      const nutri = lines(row.NTR_INFO).map((n) => `<li>${escapeHTML(n)}</li>`).join("");
      return `<article class="meal">
        <div class="meal-head">
          <h2>${MEAL_EMOJI[row.MMEAL_SC_NM] || "🍚"} ${escapeHTML(row.MMEAL_SC_NM)}</h2>
          ${row.CAL_INFO ? `<span class="kcal">🔥 ${escapeHTML(row.CAL_INFO)}</span>` : ""}
        </div>
        <ul class="menu">${dishes}</ul>
        ${nutri ? `<details class="nutri"><summary>영양 정보 보기</summary><ul>${nutri}</ul></details>` : ""}
      </article>`;
    })
    .join("");
}

// ===== 7. 날짜 바꾸기 =====
let requestId = 0;
async function load() {
  const id = ++requestId;
  const ymd = toYMD(current);
  $("dateLabel").textContent = `${current.getMonth() + 1}월 ${current.getDate()}일 (${WEEK[current.getDay()]})`;
  $("datePicker").value = toInput(current);
  renderWeek();
  $("meals").innerHTML = `<div class="loading">🍳 급식 메뉴를 가져오는 중…</div>`;
  const result = await fetchMeals(ymd);
  if (id === requestId) renderMeals(result); // 빠르게 날짜를 넘길 때 옛날 결과가 덮어쓰지 않도록
}
function go(d) {
  current = new Date(d);
  load();
}

// ===== 8. 버튼 연결 =====
$("prevDay").onclick = () => go(addDays(current, -1));
$("nextDay").onclick = () => go(addDays(current, 1));
$("todayBtn").onclick = () => go(new Date());
$("datePicker").onchange = (e) => e.target.value && go(new Date(e.target.value + "T00:00:00"));
$("dateLabel").onclick = () => $("datePicker").showPicker && $("datePicker").showPicker();
$("forceSample").onchange = load;
$("apiKey").value = localStorage.getItem("neisKey") || "";
$("saveKey").onclick = () => {
  const v = $("apiKey").value.trim();
  v ? localStorage.setItem("neisKey", v) : localStorage.removeItem("neisKey");
  Object.keys(cache).forEach((k) => delete cache[k]);
  load();
};
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  if (e.key === "ArrowLeft") go(addDays(current, -1));
  if (e.key === "ArrowRight") go(addDays(current, 1));
});

renderAllergyPicker();
load();

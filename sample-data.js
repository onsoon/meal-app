// 인터넷이 안 되거나 NEIS 서버가 응답하지 않을 때 보여 줄 "예시" 급식 데이터입니다.
// 실제 급식이 아니라, 날짜에 따라 메뉴를 섞어서 만들어 내는 가짜 데이터예요.
// 메뉴 뒤 괄호 숫자는 NEIS와 같은 방식의 알레르기 번호입니다.
const SAMPLE_MENU = {
  rice: ["쌀밥", "흑미밥", "현미밥", "기장밥", "카레라이스 (2.5.6.10.13.)", "김치볶음밥 (1.5.6.10.)", "참치마요덮밥 (1.5.6.)"],
  soup: ["된장국 (5.6.)", "미역국 (5.6.16.)", "어묵국 (1.5.6.)", "콩나물국", "순두부찌개 (5.6.10.18.)", "김치찌개 (5.6.10.)", "소고기무국 (5.6.16.)"],
  main: ["돈까스&소스 (1.2.5.6.10.12.13.)", "닭갈비 (5.6.13.15.)", "제육볶음 (5.6.10.13.)", "고등어구이 (7.)", "불고기 (5.6.13.16.)", "치즈떡볶이 (2.5.6.13.)", "탕수육 (1.5.6.10.12.13.)", "찜닭 (5.6.13.15.)"],
  side: ["계란말이 (1.)", "시금치나물 (5.6.)", "감자채볶음", "어묵볶음 (1.5.6.)", "잡채 (5.6.10.16.)", "멸치볶음 (5.6.)", "오이무침 (5.6.13.)", "새우튀김 (1.5.6.9.)"],
  kimchi: ["배추김치 (9.13.)", "깍두기 (9.13.)", "총각김치 (9.13.)"],
  dessert: ["우유 (2.)", "요구르트 (2.)", "귤", "사과", "바나나", "초코케이크 (1.2.5.6.)", "식혜", "아이스크림 (2.)"],
};

// 날짜(YYYYMMDD)로 항상 같은 메뉴가 나오도록 하는 간단한 "가짜 랜덤"
function seeded(seed) {
  let x = seed % 2147483647;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

function makeSampleMeals(ymd) {
  const day = new Date(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6)).getDay();
  if (day === 0 || day === 6) return []; // 주말은 급식 없음
  const rand = seeded(Number(ymd));
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const dishes = [pick(SAMPLE_MENU.rice), pick(SAMPLE_MENU.soup), pick(SAMPLE_MENU.main), pick(SAMPLE_MENU.side), pick(SAMPLE_MENU.kimchi), pick(SAMPLE_MENU.dessert)];
  const kcal = (700 + Math.floor(rand() * 200)).toFixed(1);
  return [
    {
      MMEAL_SC_NM: "중식",
      MLSV_YMD: ymd,
      DDISH_NM: dishes.join("<br/>"),
      CAL_INFO: `${kcal} Kcal`,
      NTR_INFO: "탄수화물(g) : 118.2<br/>단백질(g) : 32.5<br/>지방(g) : 21.4<br/>칼슘(mg) : 310.7<br/>철분(mg) : 4.2",
    },
  ];
}

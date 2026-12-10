// =====================================================================
// 🔥 Firebase Realtime Database 설정 (30명 학급 실시간 멀티플레이용)
// =====================================================================
// 1. 아래 databaseURL이 비어("") 있으면 자동으로 [로컬 멀티탭 테스트 모드]로 동작합니다.
//    (같은 PC에서 브라우저 탭 2~3개 + teacher.html을 열면 설정 없이 즉시 실시간 연동 테스트 가능!)
//
// 2. 실제 교실에서 학생 30명(크롬북/태블릿/PC)이 함께 접속하려면:
//    ① https://console.firebase.google.com 에서 무료 프로젝트 생성
//    ② 좌측 [빌드] -> [Realtime Database] -> [데이터베이스 만들기] (테스트 모드 시작)
//    ③ 상단에 표시되는 URL(예: https://my-science-default-rtdb.asia-southeast1.firebasedatabase.app)을
//       아래 databaseURL 칸에 붙여넣고 저장하면 즉시 30명 실시간 동기화 활성화!
// =====================================================================
window.FIREBASE_CONFIG = {
  databaseURL: "https://science-monsters-default-rtdb.asia-southeast1.firebasedatabase.app", // 예: "https://science-monsters-default-rtdb.asia-southeast1.firebasedatabase.app"
  apiKey: "AIzaSyBi-CBJPaqsT3BU2wpDEGFKjtuNNjpNO9U",      // 🔐 프로젝트 설정 > 웹 앱의 apiKey. 넣으면 익명 로그인 + 보안 규칙(database.rules.json) 모드로 동작
  defaultClassCode: "2-3"
};

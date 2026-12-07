/* CEC AI 튜터 공통 연결 설정 (사이트 전체가 /tutor/go.html?camp=a|b|c 로 연결된다)
 *
 * route 값 (시각·날짜로 바뀌는 자동 전환 없음. 운영자가 이 파일을 직접 고칠 때만 바뀐다)
 *   'legacy'  : 기존 GPT 주소(legacyUrl). 화면에 "기존 튜터가 열리지 않으면 일반 ChatGPT로 이용" 보조 버튼이 함께 나온다.
 *   'general' : 일반 ChatGPT + 튜터 지침·수업 정보 복사(붙여넣기). 기존 GPT 종료가 확인되면 운영자가 이 값으로 바꾼다.
 *   'plugin'  : pluginUrl (운영자가 직접 바꿀 때만. pluginUrl이 비면 general)
 *   (예전 'auto' 값은 시각 판단 없이 'legacy'로 취급한다)
 * 공개 Plugin이 승인되어도 자동 전환하지 않는다.
 * 어떤 경로든 연결 화면에서 연령별 이용 조건 확인 후 사용자가 버튼을 눌러야 이동한다(자동 이동 없음).
 * 수업 정보는 주소(URL)에 싣지 않는다(?q= 사용 안 함). 복사 후 붙여넣기만 쓴다.
 * avatar: 공식 캐릭터 이미지 경로. 사이트에 공식 이미지가 없으면 '' (이름 배지로 표시, 새 캐릭터를 만들지 않음).
 */
window.CEC_TUTOR_CONFIG = {
  version: '2026-12-06-general',
  generalUrl: 'https://chatgpt.com/',
  // 수업 정보 자동 전달 스위치. false(기본)면 연결 화면은 튜터 지침만 쓰고, 수업 정보는 수업 페이지의 복사 버튼으로 직접 붙여넣는다.
  // true로 바꾸는 것은 별도 후속 업무(엄격한 교재 출처 검증) 승인 후에만. tutor-link.js의 AUTO_LESSON과 함께 바꾼다.
  autoLesson: false,
  handoffMaxAgeSec: 120,
  camps: {
    a: { tutor: 'Robo', label: 'Camp A', level: '초등', color: '#4a7c59', avatar: '/assets/images/robo.png', route: 'general', legacyUrl: 'https://chatgpt.com/g/g-69b4931ba6d4819194bb864aed20723b', pluginUrl: '', instructions: '/tutor/instructions/robo.txt' },
    b: { tutor: 'Rex',  label: 'Camp B', level: '중고등', color: '#0ea5e9', avatar: '/assets/img/robo_jump.png', route: 'general', legacyUrl: 'https://chatgpt.com/g/g-69b497878a448191b2b2487f4f695166', pluginUrl: '', instructions: '/tutor/instructions/rex.txt' },
    c: { tutor: 'Vix',  label: 'Camp C', level: '성인', color: '#2563eb', avatar: '/assets/img/robo_jump.png', route: 'general', legacyUrl: 'https://chatgpt.com/g/g-69b48918e32c81919f5a6c6c6d187df3', pluginUrl: '', instructions: '/tutor/instructions/vix.txt' }
  }
};

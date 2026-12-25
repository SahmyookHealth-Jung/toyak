# ToYak v2 — AI Handoff Log

- **상태 (2026-12-25, Antigravity 구현 · Claude Code 검수·배포)**: `begin_checkout`·`purchase` 공용 `toAnalyticsItems`(`items` 6키), `createId('ord'/'sub')`, CRM 배너 1280/375px 반응형, `--font-mono`·`ProductVisual` 한글 Pretendard 폴백, `"설문"` 문구 교체 6건 완료 (`docs/` 기존 변경분 보존).
- **검증**: `npm run lint`(0) · `npm run build`(18/18) · 프로덕션 브라우저 2종 주문(`items` 2건·`ord_` ID 2건 고유·QA 경고 0·콘솔 에러 0) 및 1280px/375px 배너·모바일 주문번호 줄바꿈 통과.
- **CRM·연동 유지**: `camp_cart_ab` 60초 자동 실행, Supabase RLS 완료. GTM **버전 4 게시 완료**: 배포본 주문으로 GA4 실시간 보고서에서 `purchase` `value` 33150과 매개변수 16개 확인, `gtm.init` 전송 중단. GA4 맞춤 정의 17개 등록 완료. GA4 속성 통화 USD → KRW 변경 필요(`docs/gtm/README.md`).
- **배포·다음 단계 (Claude Code)**: 배포본 2종 주문에서 `begin_checkout`·`purchase` `items` 2건 전송 확인, `docs/screenshots/` 재촬영 완료(수정 전 화면은 `before/`). 다음은 GA4·Supabase 구매 건수·매출 대조 → CSM Health Score 착수.

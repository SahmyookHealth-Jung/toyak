# ToYak v2 — AI Handoff Log

- **상태 (2026-12-25, Claude Code)**: Phase 1 마감. Antigravity 교차 리뷰 18건 검수·수용, Claude Code 후속 5건(RLS SQL, 장바구니 이탈 자동 실행, 무료배송 분기, 상품 문구·TAXONOMY, README) 완료. `lint`·`build`·프로덕션 화면 점검 통과.
- **CRM 동작 기준**: `camp_cart_ab`는 담은 뒤 60초 미결제 시 자동 실행(구매 전 24시간에 1회). `/admin` 시뮬레이터는 무료배송 여부와 무관하게 기본 A/B안을 보여준다. `toyak_cart_v2` 키를 바꾸면 `engine.ts`의 `CART_STORAGE_KEY`도 함께 바꾼다.
- **사용자 작업**: Supabase SQL Editor에서 `supabase/rls.sql` 실행(필수), `supabase/schema.sql` 재실행(선택, 상품 문구 갱신).
- **남은 일**: `docs/screenshots/`는 수정 전 화면이라 커밋하지 않음 → 배포본 기준으로 재촬영. 해지 방어 캠페인의 인앱 기록 시점(해지 확정 → 사유 선택) 조정 검토.
- **다음 단계**: GTM·GA4·Supabase 이벤트 수와 매출 대조 → CSM Health Score.

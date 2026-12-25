# ToYak v2 — AI Handoff Log

- **상태 (2026-12-25, Antigravity 구현 · Claude Code 검수·배포)**: `/csm` 대시보드(`src/app/csm/page.tsx`, `CsmDashboard.tsx`, `CsmAccountDrawer.tsx`) 및 `/admin` 상단 `"CSM 대시보드"` 링크 추가 완료. `src/lib/`·`supabase/`·`docs/` 기존 미커밋 파일 미변경.
- **검증**: `npm run lint`(0) · `npm run build`(19/19, `cacheComponents` 유지) · `npm run start` 1280px/375px 통과(위험 8·주의 8·온보딩 5·건강 29 = 50곳, `null → 데이터 없음`, 키보드 Enter/`Esc` 상세 패널, 타 화면 왕복 후 초기화, 쇼핑몰 이벤트 0건, 콘솔 에러 0건).
- **포트폴리오**: `docs/portfolio/case-studies.md` 사례 2건(GA4 매개변수 누락, 위험 고객사 선별). 수치를 바꾸면 이 문서도 함께 확인한다.
- **유지 사항**: GTM v4 게시·GA4 맞춤 정의 17개·통화 KRW·Supabase RLS 완료(`docs/gtm/README.md`). `supabase/csm/` 50곳 독립 재계산 및 `anon` 차단 확인 완료.
- **검수 수정·다음 단계 (Claude Code)**: `/csm`에서 건강 등급의 "취약" 오표시 제거, 상세 패널 초점 고정·복귀 추가. 다음은 GA4·Supabase 구매 건수·매출 대조.

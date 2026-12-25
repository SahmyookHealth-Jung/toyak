# ToYak v2 — AI Handoff Log

> 두 AI(Claude Code ↔ Gemini Antigravity)가 작업 후 최신 상태를 5줄 내외로 기록하고 커밋합니다.

## 현재 마일스톤
- **Phase 0 (초기 세팅)**: 완료 (2026-12-25)
- **다음 목표**: Phase 1 — 코어 로직(`tracker`·`crm`·`data`) + 6개 화면 UI 구현

## 완료 내역 (2026-12-25, Antigravity)
- `C:\dev\toyak` Next.js(App Router, TS, Tailwind) + `@supabase/supabase-js`, `@amplitude/analytics-browser`, `lucide-react` 설치 완료
- 공용 기준 문서 생성: `CLAUDE.md`, `docs/SPEC.md`, `docs/TAXONOMY.md`, `docs/HANDOFF.md`
- Supabase 초기 스키마 및 시드 데이터 작성: `supabase/schema.sql`, `.env.example`, `src/lib/supabase/client.ts`

## 다음 작업 배분 (바로 착수 가능)
1. **Claude Code 추천 작업 (핵심 로직)**:
   - `src/lib/data/products.ts` (건기식 6종 마스터 데이터 + 설문 추천 매핑)
   - `src/lib/analytics/tracker.ts` (16개 이벤트 타입 안전 래퍼 + GTM `dataLayer` + Amplitude + Supabase `event_logs` + QA 버그 3종 토글/검증기)
   - `src/lib/crm/engine.ts` + `src/app/api/crm/webhook/route.ts` (CRM 시나리오 3종 평가 + A/B 50:50 분기 + Slack/Webhook 전송)
2. **Antigravity 추천 작업 (UI·화면)**:
   - `src/app/layout.tsx`, `src/components/` (ToYak 브랜드 디자인 시스템, GNB, 인앱 CRM 배너, 장바구니 상태)
   - 6개 화면 구현 (`/`, `/quiz`, `/products`, `/cart`·`/checkout`, `/my`, `/admin`)
   - 브라우저 서브에이전트로 전체 플로우 클릭 검증 및 포트폴리오 스크린샷 확보
3. **사용자(승우님) 준비 사항 (병행 가능)**:
   - Supabase 프로젝트 생성 → `supabase/schema.sql` 실행 → `.env.local`에 URL/Anon Key 입력
   - GTM / GA4 / Amplitude(무료) 계정 생성 후 ID 확보 (없어도 로컬/데모는 정상 동작)

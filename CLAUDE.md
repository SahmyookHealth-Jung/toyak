# ToYak — Dual-AI 작업 규칙 (Claude Code + Gemini Antigravity)

이 저장소는 **맞춤형 건강기능식품 D2C·정기구독몰 `ToYak`**을 기반으로, 마테크(GA4·GTM·Amplitude)·CRM 자동화·B2B 세일즈·CSM(Bowtie 수익 모델)을 실증하는 포트폴리오 프로젝트입니다.

## 1. 작업 시작 전 필독 (단일 진실 소스)
작업 전 반드시 아래 3개 문서를 확인하고, 작업 종료 후 `docs/HANDOFF.md`를 5줄 이내로 갱신합니다.
- `docs/SPEC.md` — 서비스 기획, 화면 6개, UI 톤앤매너, CRM 시나리오 3종, Bowtie 확장 로드맵
- `docs/TAXONOMY.md` — 핵심 이벤트 16종 스키마, 공통 속성, QA 의도적 버그 스펙
- `docs/HANDOFF.md` — 현재 진행 단계, AI 간 인수인계 로그

## 2. 역할 및 폴더 분리 (충돌 방지)
- **의사결정자 (사용자)**: 기획 승인, 우선순위 결정, 최종 검토
- **Gemini Antigravity (UI·브라우저 실증 리드)**:
  - 주 담당 경로: `src/app/`, `src/components/`, `public/`
  - 역할: 디자인 시스템, 6개 화면 UI 구현, 반응형 마감, 브라우저 실제 클릭·`dataLayer` 발화 확인 및 포트폴리오 스크린샷
- **Claude Code (설계·핵심 로직·교차 감사 리드)**:
  - 주 담당 경로: `src/lib/analytics/`, `src/lib/crm/`, `src/lib/supabase/`, `supabase/`, `scripts/`, `docs/`
  - 역할: 트래킹 SDK/DataLayer 래퍼, CRM 트리거·A/B 분기·Webhook API, DB 스키마·SQL(Health Score), 마테크 스택 스캐너, 택소노미 QA 교차 리뷰

## 3. 공통 개발 원칙
- **무료 배포 & 콜드스타트 0초**: Vercel + Supabase Free 기준으로 가볍게 유지합니다.
- **Graceful Fallback**: `.env.local`에 외부 키(Supabase/GTM/Amplitude/Webhook)가 없어도 앱과 `/admin` 시연 패널이 에러 없이 동작해야 합니다.
- **재활용성**: UI와 카피는 실제 상용 웰니스 D2C 브랜드 수준으로 정갈하게 작성합니다. (더미 티 최소화)
- **검증 명령**: 변경 후 `npm run build` 통과를 기본 확인 기준으로 삼습니다.

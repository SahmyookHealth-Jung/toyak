# ToYak v2 — AI Handoff Log

> 두 AI(Claude Code ↔ Gemini Antigravity)가 작업 후 최신 상태를 5줄 내외로 기록하고 커밋합니다.

## 현재 마일스톤
- **Phase 0 (초기 세팅)**: 완료 (2026-12-25)
- **Phase 1 (ToYak D2C 스토어 + 마테크 16종 트래커 + CRM 자동화 3종 + Growth Lab)**: **완료 & E2E 검증 통과** (2026-12-25)
- **다음 목표**: Phase 2 — 외부 서비스 연결(Supabase · GTM/GA4 · Amplitude · Vercel 배포) 및 Bowtie 확장(Stage 2 온보딩 패키지 / Stage 1 마테크 스택 스캐너·HubSpot / Stage 5 SQL Health Score)

## 완료 내역 (2026-12-25, Claude Code + Antigravity 병렬 구현 & 교차 검증)
- **Claude Code (`src/lib/`, `src/app/api/`)**: 상품 상세 데이터(`QUIZ_STEPS`, `getQuizRecommendation`, 리뷰·섭취법·주의사항), 16종 이벤트 트래커(`dataLayer`·Amplitude·Supabase·QA 결함 3종 검증기), CRM 자동화 엔진 3종 + `/api/crm/webhook` 서버 라우트 구현
- **Antigravity (`src/app/`, `src/components/`)**: Toss·Apple·Ritual 벤치마킹 기반 6개 화면(`/`, `/quiz`, `/products`, `/products/[id]`, `/cart`, `/checkout`, `/my`, `/admin`) 및 자체 SVG 보틀 비주얼·해지 방어 모달·Growth Lab 구현
- **교차 리뷰 5건 반영 & 브라우저 E2E 검증 완료**: 배송비 포함 `purchase.value` 일치, React `#418` 하이드레이션 0건, 구독 이벤트 콜백 외부화, `quiz_started` 단일화, 신규 설문·상품 상세 데이터 연결 완료 (`npm run build` 18/18 통과, 5개 라우트 콘솔·네트워크 에러 0건)

## 다음 작업 배분
1. **사용자(승우님) 외부 계정 키 연결 → Vercel 무료 배포**
   - Supabase 프로젝트 생성 → `supabase/schema.sql` 실행 → `.env.local` 입력
   - GTM / GA4 / Amplitude(무료) ID 입력 → 실제 DebugView · Amplitude 퍼널 캡처 확보
2. **Stage 1·2·5 확장(선택 순서대로 진행)**:
   - Stage 2: 가상 고객사 30일 온보딩 패키지 (WBS · SDK 연동 가이드 · 킥오프 덱)
   - Stage 1: 공개 마테크 스택 스캐너 + HubSpot 파이프라인 + AI 콜드메일/MEDDPICC/ROI 계산기
   - Stage 5: 가상 고객사 50곳 합성 DB + SQL Health Score + Looker Studio + QBR/업셀 덱

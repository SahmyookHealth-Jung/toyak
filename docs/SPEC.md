# ToYak v2 — Product & Growth Specification

> 최종 갱신: 2026-12-25 · 소유자: 정승우 (기획·결정) · 구현: Dual-AI (Antigravity + Claude Code)

## 1. 프로젝트 목적 및 포지셔닝
- **서비스**: 건강 관심사 진단 기반 맞춤형 건강기능식품 D2C + 정기구독몰 **`ToYak`**
- **핵심 목표**: 마테크(트래킹·분석), CRM 마케팅 자동화, B2B 세일즈·CSM 역량을 **실제 동작하는 라이브 웹앱 + 실제 툴(GA4·GTM·Amplitude·Supabase·HubSpot)**로 증명
- **장기 재활용 전략**: 단순 테스트 페이지가 아닌 상용 D2C 수준의 UI·브랜딩으로 구축해, 향후 마테크·CRM·CSM·Sales·서비스기획 포트폴리오로 모듈 발췌 재활용

### 전체 Bowtie 5단계 로드맵 (현재 1차 착수 범위: Stage 3·4 + 2 기반)
1. **[1차 핵심] Stage 3 (MarTech)**: GTM + GA4 + Amplitude 실전 연동, Event Taxonomy 16종, QA 버그 3종 디버깅
2. **[1차 핵심] Stage 4 (CRM)**: 행동 기반 자동화 시나리오 3종(설문 넛지·장바구니 A/B·해지 방어) + Webhook 알림
3. **[2차 확장] Stage 2 (Onboarding)**: 가상 고객사 30일 온보딩 패키지(WBS·연동 가이드·교육 교안)
4. **[2차 확장] Stage 1 (Sales)**: 공개 마테크 스택 스캐너 + HubSpot 파이프라인 + AI 콜드메일/MEDDPICC/ROI 계산기
5. **[2차 확장] Stage 5 (CSM)**: 가상 고객사 50곳 합성 DB + SQL Health Score + 대시보드(`/csm`) + QBR 자료 — 구현 완료 ([기준](csm/health-score.md))

---

## 2. UI / 브랜드 가이드라인
- **톤앤매너**: 클린 웰니스 D2C (Clean White `#FFFFFF` / Warm Gray `#F7F8F6` 배경 + Deep Forest Green `#14532D` 메인 포인트 + Soft Mint `#DCFCE7` 보조 강조 + Charcoal `#111827` 텍스트)
- **레이아웃**: 모바일·데스크톱 반응형, 상단 고정 GNB(로고 / 건강 설문 / 스토어 / 구독관리 / Growth Admin 배지 / 장바구니 카운트)
- **원칙**: "포트폴리오용 가짜 사이트" 느낌이 나지 않도록 상품 설명·성분·가격·정기구독 15% 할인 혜택을 실제 브랜드처럼 자연스럽게 구성. 단, 결제 화면에는 "포트폴리오 데모 결제(실제 청구 없음)" 안내를 깔끔히 표기.

---

## 3. 화면 구성 (총 6개)

| # | 경로 | 화면명 | 핵심 기능 |
|---|---|---|---|
| 1 | `/` | **홈** | 브랜드 히어로("30초 진단으로 내 몸에 맞는 영양제 구독"), 건강 고민 태그 바로가기(피로·눈·장·수면·면역), 베스트 상품 6종 |
| 2 | `/quiz` | **30초 건강 설문** | 3단계 위저드(① 고민 태그 복수 선택 → ② 생활습관/수면·식습관 → ③ 월 예산) → 맞춤 팩 추천 결과 + 일괄 장바구니 담기 |
| 3 | `/products`, `/products/[id]` | **상품 목록·상세** | 고민 태그 필터, 상세 페이지 내 **단품 구매 vs 정기구독(15% 할인·30/60일 주기)** 토글, 성분·리뷰, 장바구니 담기 |
| 4 | `/cart`, `/checkout` | **장바구니·결제** | 수량/구독 변경, 크로스셀 추천 상품 추가, 쿠폰 입력(`TOYAK10`, `FREESHIP`), 데모 결제 완료 화면 |
| 5 | `/my` | **마이페이지·구독관리** | 보유 구독 리스트, 배송 주기 변경(30↔60일), **구독 해지 버튼 → 사유 선택 → 사유별 해지 방어 모달(1개월 일시정지 / 20% 할인)** |
| 6 | `/admin` | **Growth & CRM 콘솔** | ① 실시간 이벤트 로그 뷰어(GTM/Amplitude/Supabase 상태) ② CRM 시나리오 3종 즉시 시뮬레이터 & A/B 분기 확인 ③ **QA 의도적 버그 3종 ON/OFF 스위치** ④ 핵심 퍼널 요약 카드 |

---

## 4. CRM 마케팅 자동화 시나리오 3종

| # | 캠페인 ID | 시나리오 | 트리거 | 자동 액션 | 핵심 KPI |
|---|---|---|---|---|---|
| 1 | `camp_quiz_nudge` | **설문 후 미구매 넛지** | `quiz_completed` 발생 후 미구매 상태 | 선택한 `health_tags` 기반 개인화 인앱 배너 + 로그/Webhook 기록 | 설문→구매 전환율 |
| 2 | `camp_cart_ab` | **장바구니 이탈 A/B 테스트** | `add_to_cart` 후 60초간 미결제 (시연용 기준, 구매 전까지 24시간에 1회) | 유저 `ab_group` 50:50 자동 배정 → **A안(`TOYAK10` 10% 쿠폰)** vs **B안(`FREESHIP` 무료배송)** 자동 노출. 이미 무료배송 대상(정기구독 포함 또는 5만 원 이상)이면 B안은 쿠폰 대신 무료배송 적용 안내로 대체 | 장바구니 회수율, 객단가(AOV) |
| 3 | `camp_churn_defense` | **구독 해지 방어** | `cancel_intent_clicked` → 사유 선택 | 사유별 오퍼 분기(`leftover` → 1개월 일시정지 / `price` → 다음 달 20% 할인) + LTV 10만 원 이상 해지 시 **Slack/Webhook 알림** | 해지 방어율(Save Rate), 방어된 MRR |

---

## 5. 기술 스택
- **Frontend / API**: Next.js (App Router), TypeScript, Tailwind CSS, `lucide-react`
- **Database**: Supabase (PostgreSQL) — 미연결 시 LocalStorage/메모리 Fallback 지원
- **Analytics**: Google Tag Manager (`window.dataLayer`), GA4, Amplitude (`@amplitude/analytics-browser`)
- **Hosting**: Vercel (Free)

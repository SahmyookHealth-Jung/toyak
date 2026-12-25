# ToYak

30초 건강 설문으로 영양제를 추천하고 정기구독으로 이어지는 맞춤형 건강기능식품 D2C 데모입니다. 2024년에 만든 투약 관리 앱 ToYak의 기획을 영양제 큐레이션 커머스로 발전시켰습니다.
쇼핑몰 자체보다 **이벤트 설계 → 데이터 수집 → QA → CRM 자동화**가 한 서비스 안에서 어떻게 연결되는지 보여주기 위해 만들었습니다.

**라이브 데모: https://toyak.vercel.app** · 운영 콘솔: [/admin](https://toyak.vercel.app/admin) · CSM 대시보드: [/csm](https://toyak.vercel.app/csm)

> 포트폴리오용 데모입니다. 실제 결제와 배송은 이루어지지 않으며, 상품과 리뷰는 예시입니다.

## 3분 둘러보기

1. [홈](https://toyak.vercel.app)에서 30초 건강 설문을 마치면 고민·생활습관·예산에 맞춘 조합이 나오고, 상단에 개인화 배너가 뜹니다.
2. 추천 상품을 장바구니에 담고 60초간 결제하지 않으면 A/B 그룹에 따라 다른 혜택이 노출됩니다.
3. [구독 관리](https://toyak.vercel.app/my)에서 해지를 누르면 사유에 따라 1개월 일시정지 또는 20% 할인을 제안합니다.
4. [Growth Lab](https://toyak.vercel.app/admin)에서 방금 발생한 이벤트와 CRM 발송 이력을 확인하고, QA 버그를 켜서 검증기가 잡아내는 과정을 볼 수 있습니다.

## 아키텍처

```mermaid
flowchart LR
  UI[Next.js 화면] --> T[이벤트 트래커]
  T --> V[QA Validator]
  V --> D[dataLayer] --> G[GTM / GA4]
  V --> A[Amplitude]
  V --> S[(Supabase event_logs)]
  V --> L[Growth Lab 실시간 로그]
  T -- 이벤트 구독 --> C[CRM 엔진]
  C --> B[인앱 배너]
  C --> CL[(Supabase crm_logs)]
  C --> W["/api/crm/webhook"] --> X[Slack · Make · n8n]
```

| 영역 | 구현 |
|---|---|
| 화면·API | Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4 |
| 분석 | GTM `dataLayer`, GA4, Amplitude Browser SDK |
| 데이터 | Supabase (PostgreSQL, Row Level Security) |
| 배포 | Vercel |

모든 이벤트는 [tracker.ts](src/lib/analytics/tracker.ts) 한 곳을 거칩니다. 외부 키가 없거나 전송에 실패해도 화면은 정상 동작하고, 이벤트별 전송 성공 여부가 로그에 남습니다.

## Event Taxonomy 16종

| 단계 | 이벤트 |
|---|---|
| 탐색·설문 | `quiz_started` `quiz_step_completed` `quiz_completed` |
| 커머스 | `view_item` `select_purchase_type` `add_to_cart` `begin_checkout` `apply_coupon` `purchase` |
| 구독·리텐션 | `subscription_cycle_changed` `cancel_intent_clicked` `cancel_reason_selected` `retention_offer_accepted` `subscription_canceled` |
| CRM | `crm_message_triggered` `crm_message_clicked` |

모든 이벤트에 유저·세션 ID, A/B 그룹, 건강 고민 태그, 유입 경로가 함께 기록됩니다. 속성별 타입과 발화 시점은 [TAXONOMY.md](docs/TAXONOMY.md)에 있습니다.

## CRM 시나리오 3종

| 캠페인 | 실행 조건 | 동작 | 핵심 지표 |
|---|---|---|---|
| 설문 후 미구매 넛지 | 설문 완료 | 고민 태그에 맞춘 상품 추천 배너, Webhook | 설문 → 구매 전환율 |
| 장바구니 이탈 A/B | 담은 뒤 60초간 미결제 | A안 10% 쿠폰 / B안 무료배송 | 장바구니 회수율, 객단가 |
| 구독 해지 방어 | 해지 사유 선택, 해지 확정 | 사유별 유지 혜택 제안, LTV 10만 원 이상 해지 시 Webhook 알림 | 해지 방어율, 방어 MRR |

- A/B 그룹은 유저 ID 해시로 50:50 배정하며, 같은 유저는 항상 같은 그룹에 속합니다.
- 장바구니 메시지는 구매 전까지 24시간에 한 번만 노출합니다. 이미 무료배송 대상이면 쓸 수 없는 쿠폰 대신 무료배송 적용 안내를 보여줍니다.

60초는 시연을 위한 값입니다. 실제 서비스라면 구매 소요 시간 분포를 보고 정해야 합니다.

## 트래킹 QA

### 의도적 버그 3종

Growth Lab에서 켜고 끌 수 있습니다. 검증기는 스위치 상태를 참조하지 않고, 실제로 전송되는 값만 보고 판정합니다.

| 버그 | 비즈니스 영향 | 탐지 방식 |
|---|---|---|
| `purchase` 중복 발화 | 매출 2배 집계 | 같은 `transaction_id` 재등장 |
| 금액을 `"39000원"` 문자열로 전송 | 매출 합산 누락 | 금액 속성 타입 검사 |
| `purchase_type`, `currency` 누락 | 구독 전환 분석 불가 | 필수 속성 검사 |

### 개발 중 실제로 찾아 고친 문제

| 증상 | 원인 | 조치 |
|---|---|---|
| 두 번째 주문에서 `begin_checkout`이 누락되고 이전 완료 화면이 표시됨 | Cache Components가 떠난 화면의 상태를 보존 | 새로 진입할 때마다 결제 화면 상태를 초기화 |
| 배송비가 붙은 주문의 `purchase.value`가 결제 금액보다 3,000원 적음 | 주문 금액 계산에서 배송비 누락 | 화면과 이벤트의 금액 기준을 통일 |
| 60일 주기 구독의 MRR이 2배로 집계됨 | 배송 1회 금액을 월 금액으로 사용 | 30일 기준으로 환산 |
| 배송 주기를 키보드로 고르면 이벤트가 2번 발화됨 | 버튼 안에 버튼이 중첩되어 키 입력이 전파 | 두 선택 영역을 분리 |

## CSM Health Score

가상 고객사 50곳의 이용 데이터로 **오늘 누구에게 왜 연락해야 하는지**를 SQL로 뽑습니다. 고객사별로 점수, 등급, 가장 약한 항목, 다음 행동이 함께 나옵니다.

- 활성 좌석, 사용 추세, 기능 활용, 고객 지원, 결제, NPS를 100점으로 환산합니다.
- 장기 미납이나 갱신 직전의 사용량 감소처럼 평균에 가려지는 위험은 점수와 상관없이 위험으로 올립니다. 위험 8곳 중 5곳이 점수만으로는 "주의"였습니다.
- 확장 제안은 건강한 고객사에게만 합니다.

배점은 실제 이탈 데이터로 검증하지 않은 가설입니다. 기준과 한계는 [Health Score 문서](docs/csm/health-score.md), 활용 예시는 [QBR 자료](docs/csm/qbr-acc_019.md)에 있습니다.

## 로컬 실행

```bash
npm install
npm run dev
```

환경 변수 없이도 모든 화면이 동작합니다. 외부 서비스를 연결하려면 `.env.example`을 `.env.local`로 복사해 값을 채웁니다.

| 변수 | 용도 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 이벤트·CRM 로그 저장 |
| `NEXT_PUBLIC_GTM_ID` | GTM 컨테이너 (GA4 태그는 GTM에서 설정) |
| `NEXT_PUBLIC_AMPLITUDE_API_KEY` | Amplitude 전송 |
| `CRM_WEBHOOK_URL` | CRM 알림을 받을 Webhook (서버 전용) |

Supabase는 SQL Editor에서 [schema.sql](supabase/schema.sql), [rls.sql](supabase/rls.sql) 순서로 실행합니다. `rls.sql`을 적용하면 공개 키로는 로그 추가와 상품 조회만 할 수 있습니다.

## 한계

- 실제 고객 트래픽이 없으므로 A/B 테스트는 배정·노출·측정 구조까지만 구현했으며, 성과 수치는 제시하지 않습니다.
- 주문과 구독 정보는 브라우저(LocalStorage)에 저장됩니다. 로그인과 실제 결제는 범위에 넣지 않았습니다.

## 문서

[프로젝트 사례](docs/portfolio/case-studies.md) · [서비스 기획](docs/SPEC.md) · [이벤트 정의](docs/TAXONOMY.md) · [작업 로그](docs/HANDOFF.md)

기획과 의사결정은 정승우가 맡았고, 구현과 교차 리뷰에는 Claude Code와 Gemini Antigravity를 활용했습니다.

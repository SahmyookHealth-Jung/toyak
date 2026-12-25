# ToYak v2 — Event Taxonomy & QA Specification

> 기준: GA4 표준 전자상거래 + Amplitude 커스텀 이벤트 병행 · 모든 이벤트는 단일 트래커(`src/lib/analytics/tracker.ts`)를 통해 `dataLayer` + `Amplitude` + `Supabase(event_logs)` + `/admin` 실시간 뷰어로 동시 전송

## 1. 공통 프로퍼티 (모든 이벤트 자동 첨부)

| 키 | 타입 | 예시 | 설명 |
|---|---|---|---|
| `user_id` | `string` | `"usr_a1b2c3"` | 익명/데모 유저 식별자 (LocalStorage 영속) |
| `session_id` | `string` | `"ses_9f8e7d"` | 브라우저 세션 ID |
| `ab_group` | `"A" \| "B"` | `"A"` | `user_id` 해시 기반 50:50 고정 배정 |
| `health_tags` | `string[]` | `["fatigue", "eye"]` | 설문으로 수집된 건강 고민 태그 |
| `utm_source` | `string` | `"instagram"` / `"direct"` | URL 쿼리 파라미터에서 수집 |
| `page_path` | `string` | `"/products/1"` | 현재 경로 |
| `timestamp` | `string` | ISO-8601 | 클라이언트 발생 시각 |

---

## 2. 핵심 이벤트 16종 스키마

| # | 단계 | 이벤트명 | 발화 시점 | 필수 프로퍼티 (타입) |
|---|---|---|---|---|
| 1 | 탐색·설문 | `quiz_started` | 설문 시작 클릭 | `entry_point: string` (`hero` / `gnb` / `banner`) |
| 2 | 탐색·설문 | `quiz_step_completed` | 설문 각 스텝 다음 클릭 | `step_number: number`, `selected_values: string[]` |
| 3 | 탐색·설문 | `quiz_completed` | 설문 추천 결과 노출 | `health_tags: string[]`, `recommended_count: number` |
| 4 | 커머스 | `view_item` | 상품 상세 페이지 진입 | `item_id: string`, `item_name: string`, `category: string`, `price: number` |
| 5 | 커머스 | `select_purchase_type` | 단품↔정기구독 토글 | `item_id: string`, `purchase_type: "one_time" \| "subscription"`, `cycle_days?: number` |
| 6 | 커머스 | `add_to_cart` | 장바구니 담기 클릭 | `item_id: string`, `item_name: string`, `purchase_type: string`, `quantity: number`, `value: number`, `currency: "KRW"` |
| 7 | 커머스 | `begin_checkout` | 결제 페이지 진입 | `cart_value: number`, `item_count: number`, `has_subscription: boolean`, `currency: "KRW"` |
| 8 | 커머스 | `apply_coupon` | 쿠폰 적용 성공 | `coupon_code: string`, `discount_amount: number` |
| 9 | 커머스 | `purchase` | 데모 결제 완료 | `transaction_id: string`, `value: number`, `discount_amount: number`, `is_subscription: boolean`, `item_count: number`, `currency: "KRW"` |
| 10 | 구독·리텐션 | `subscription_cycle_changed` | 배송 주기 변경 저장 | `subscription_id: string`, `before_days: number`, `after_days: number` |
| 11 | 구독·리텐션 | `cancel_intent_clicked` | 구독 해지 버튼 클릭 | `subscription_id: string`, `sub_months: number`, `ltv_amount: number` |
| 12 | 구독·리텐션 | `cancel_reason_selected` | 해지 사유 선택 | `subscription_id: string`, `reason: "price" \| "leftover" \| "effect" \| "other"` |
| 13 | 구독·리텐션 | `retention_offer_accepted` | 방어 오퍼 수락 | `subscription_id: string`, `offer_type: "pause_1m" \| "discount_20"`, `saved_mrr: number` |
| 14 | 구독·리텐션 | `subscription_canceled` | 최종 해지 확정 | `subscription_id: string`, `reason: string`, `lost_mrr: number`, `ltv_amount: number` |
| 15 | CRM | `crm_message_triggered` | CRM 메시지 생성·노출 | `campaign_id: string`, `ab_group: "A" \| "B"`, `channel: "in_app" \| "webhook"` |
| 16 | CRM | `crm_message_clicked` | CRM 배너/CTA 클릭 | `campaign_id: string`, `ab_group: "A" \| "B"`, `cta_action: string` |

---

## 3. 마테크 QA 포트폴리오용 의도적 버그 3종 (`/admin` 토글)
면접 및 포트폴리오에서 **"트래킹 QA 및 디버깅 역량"**을 실증하기 위해 `/admin`에서 아래 3가지 결함을 켜고 끌 수 있습니다(기본값 `OFF`).

1. **`bug_duplicate_purchase`**: `purchase` 이벤트가 2회 연속 발화 → 매출 2배 과다 집계 재현
2. **`bug_string_price`**: `add_to_cart` / `purchase`의 `value`가 `number` 대신 `"39000원"` 문자열로 전송 → GA4/Amplitude 매출 합산 누락 재현
3. **`bug_missing_param`**: `add_to_cart`에서 `purchase_type` 및 `currency` 누락 → 구독 전환 분석 불가 재현

`/admin` 내 **QA Validator**가 위 3종 위반을 실시간으로 감지해 빨간 배지로 경고 표시합니다.

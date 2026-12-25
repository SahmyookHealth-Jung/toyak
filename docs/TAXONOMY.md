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
| 1 | 탐색·설문 | `quiz_started` | 설문 페이지 진입, 결과 화면의 "다시 진단" 클릭 | `entry_point: string` (아래 표 참고) |
| 2 | 탐색·설문 | `quiz_step_completed` | 설문 각 스텝 다음 클릭 | `step_number: number`, `selected_values: string[]` |
| 3 | 탐색·설문 | `quiz_completed` | 설문 추천 결과 노출 | `health_tags: string[]`, `recommended_count: number` |
| 4 | 커머스 | `view_item` | 상품 상세 페이지 진입 | `item_id: string`, `item_name: string`, `category: string`, `price: number` |
| 5 | 커머스 | `select_purchase_type` | 단품↔정기구독 토글 | `item_id: string`, `purchase_type: "one_time" \| "subscription"`, `cycle_days?: number` |
| 6 | 커머스 | `add_to_cart` | 장바구니 담기 클릭 | `item_id: string`, `item_name: string`, `purchase_type: string`, `quantity: number`, `value: number`, `currency: "KRW"` |
| 7 | 커머스 | `begin_checkout` | 결제 페이지 진입 (장바구니가 비어 있으면 발화하지 않음) | `cart_value: number`, `item_count: number`, `has_subscription: boolean`, `currency: "KRW"` |
| 8 | 커머스 | `apply_coupon` | 쿠폰 적용 성공 (같은 쿠폰 재적용 시 발화하지 않음) | `coupon_code: string`, `discount_amount: number` |
| 9 | 커머스 | `purchase` | 데모 결제 완료 | `transaction_id: string`, `value: number`, `discount_amount: number`, `is_subscription: boolean`, `item_count: number`, `currency: "KRW"` |
| 10 | 구독·리텐션 | `subscription_cycle_changed` | 배송 주기 변경 저장 | `subscription_id: string`, `before_days: number`, `after_days: number` |
| 11 | 구독·리텐션 | `cancel_intent_clicked` | 구독 해지 버튼 클릭 | `subscription_id: string`, `sub_months: number`, `ltv_amount: number` |
| 12 | 구독·리텐션 | `cancel_reason_selected` | 해지 사유 선택 | `subscription_id: string`, `reason: "price" \| "leftover" \| "effect" \| "other"` |
| 13 | 구독·리텐션 | `retention_offer_accepted` | 방어 오퍼 수락 | `subscription_id: string`, `offer_type: "pause_1m" \| "discount_20"`, `saved_mrr: number` |
| 14 | 구독·리텐션 | `subscription_canceled` | 최종 해지 확정 | `subscription_id: string`, `reason: string`, `lost_mrr: number`, `ltv_amount: number` |
| 15 | CRM | `crm_message_triggered` | CRM 메시지 생성·노출 | `campaign_id: string`, `ab_group: "A" \| "B"`, `channel: "in_app" \| "webhook"` |
| 16 | CRM | `crm_message_clicked` | CRM 배너/CTA 클릭 | `campaign_id: string`, `ab_group: "A" \| "B"`, `cta_action: string` |

### `quiz_started.entry_point` 값

설문 링크의 `?entry=` 쿼리 값을 그대로 기록합니다. 진입 링크를 추가할 때는 이 표도 함께 갱신합니다.

| 값 | 진입 위치 |
|---|---|
| `hero` | 홈 히어로 "30초 건강 설문 시작" |
| `gnb` | 상단 메뉴 "30초 건강 설문" |
| `store` | 상품 목록의 설문 안내 링크 |
| `cart` | 빈 장바구니 화면의 설문 버튼 |
| `restart` | 설문 결과 화면의 "다시 진단" |
| `direct` | `entry` 값 없이 진입 (주소 직접 입력, 푸터 링크 등) |

### 금액 속성 기준

- `purchase.value`: 상품 금액 + 배송비 − 쿠폰 할인 = 실제 결제 금액
- `saved_mrr`, `lost_mrr`: 배송 1회 금액 × 30 ÷ 배송 주기(일). 60일 주기 구독은 절반으로 환산
- `ltv_amount`: 해당 구독의 누적 결제 금액

### `items` 규격 (`begin_checkout`, `purchase`)

GA4 상품별 구매 보고서에 쓰는 상품 배열입니다. 장바구니 한 줄이 한 항목입니다.

| 키 | 타입 | 값 |
|---|---|---|
| `item_id` | `string` | 상품 ID |
| `item_name` | `string` | 상품명 (수량 표기 없이) |
| `item_category` | `string` | 상품 카테고리 |
| `item_variant` | `"one_time" \| "subscription"` | 구매 방식 |
| `price` | `number` | 1개 단가 |
| `quantity` | `number` | 수량 |

### dataLayer 전송 규칙

- GTM은 이전 push의 값을 기억하므로, 직전 이벤트에만 있던 키는 `undefined`로 비워서 보냅니다. 누락된 파라미터가 이전 값으로 채워져 오류가 가려지는 것을 막기 위해서입니다.
- `_clear: true`를 함께 보내 `health_tags` 같은 배열이 이전 값과 병합되지 않게 합니다.
- GA4로는 일부 값의 이름을 바꾸거나 제외해서 보냅니다. 매핑과 설정 파일은 [GTM 가이드](gtm/README.md)에 있습니다.

---

## 3. 마테크 QA 포트폴리오용 의도적 버그 3종 (`/admin` 토글)
면접 및 포트폴리오에서 **"트래킹 QA 및 디버깅 역량"**을 실증하기 위해 `/admin`에서 아래 3가지 결함을 켜고 끌 수 있습니다(기본값 `OFF`).

1. **`bug_duplicate_purchase`**: `purchase` 이벤트가 2회 연속 발화 → 매출 2배 과다 집계 재현
2. **`bug_string_price`**: `add_to_cart` / `purchase`의 `value`가 `number` 대신 `"39000원"` 문자열로 전송 → GA4/Amplitude 매출 합산 누락 재현
3. **`bug_missing_param`**: `add_to_cart`에서 `purchase_type` 및 `currency` 누락 → 구독 전환 분석 불가 재현

`/admin` 내 **QA Validator**가 위 3종 위반을 실시간으로 감지해 빨간 배지로 경고 표시합니다.

# GTM 컨테이너 가져오기 가이드

`toyak-gtm-container.json`은 [이벤트 택소노미](../TAXONOMY.md) 16종을 GA4로 보내는 GTM 설정이다. 태그 2개, 트리거 1개, 변수 40개로 구성된다.

## 배경

게시된 컨테이너 버전 3은 이벤트 이름만 GA4로 보내고 매개변수를 하나도 연결하지 않았다. 이벤트 태그가 초기화 시점에도 실행되어 `gtm.init`이라는 불필요한 이벤트가 GA4에 쌓였다. 이 파일은 두 문제를 고친다. 수정 전 화면은 `docs/screenshots/before/08`, `09`에 있다.

2026-12-25에 버전 4로 게시했다. 배포본에서 주문해 GA4 실시간 보고서에 `purchase`의 `value`가 들어오는 것을 확인했다(`docs/screenshots/08`, `09`).

## 1. 가져오기

1. GTM → **관리 → 컨테이너 가져오기**에서 `toyak-gtm-container.json`을 선택한다.
2. 작업공간은 **새로 만들기**, 가져오기 옵션은 **병합 → 충돌하는 태그, 트리거 및 변수를 덮어씁니다**를 고른다.
   - 태그 이름이 기존과 같아 두 태그만 교체되고 나머지는 유지된다. 확인 화면에 **삭제 0건**이 나와야 한다.
   - "덮어쓰기"를 고르면 컨테이너 설정(사용자 제공 데이터, 자동 이벤트 감지)까지 삭제된다.
3. **미리보기**로 아래 2번을 확인한 뒤 **제출 → 게시**한다. 문제가 생기면 **버전 → 버전 3 → 게시**로 되돌린다.

## 2. 미리보기 확인

| 동작 | GA4 이벤트 | 확인할 값 |
|---|---|---|
| 첫 화면 열기 | `page_view` | `gtm.init`이라는 이벤트가 없어야 함 |
| 상품 상세 열기 | `view_item` | `value`, `currency: KRW`, `items` 1개 |
| 장바구니 담기 | `add_to_cart` | `value`(숫자), `purchase_type`, `items` 1개 |
| 결제 화면 열기 | `begin_checkout` | `value` = 장바구니 금액, `items` |
| 주문 완료 | `purchase` | `transaction_id`, `value` = 결제 금액, `items`, 1회만 전송 |

## 3. GA4 맞춤 정의 등록

GA4 → **관리 → 데이터 표시 → 맞춤 정의**에서 등록한다. 범위는 모두 **이벤트**다. 등록 이후 수집분부터 보고서에 나온다. 속성의 통화는 **KRW**로 맞춘다.

- **맞춤 측정기준**: `ab_group`, `purchase_type`, `cycle_days`, `is_subscription`, `has_subscription`, `entry_point`, `step_number`, `coupon_code`, `reason`, `offer_type`, `crm_campaign_id`, `channel`, `cta_action`
- **맞춤 측정항목(통화)**: `discount_amount`, `saved_mrr`, `lost_mrr`, `ltv_amount`
- **등록하지 않음**: `user_id`, `app_session_id`, `subscription_id`, `transaction_id`. 값의 종류가 너무 많아 보고서가 `(other)`로 묶인다.

## 4. 택소노미와 다르게 보내는 값

| dataLayer | GA4 | 이유 |
|---|---|---|
| `campaign_id` | `crm_campaign_id` | GA4에서 유입 캠페인 ID로 쓰는 필드라 유입 분석이 오염된다 |
| `session_id` | `app_session_id` | GA4 자체 세션 ID와 혼동을 막는다 |
| `cart_value` (`begin_checkout`) | `value` | GA4 표준 금액 필드 |
| `price` (`view_item`) | `value`, `price` | GA4 표준 금액 필드. 이 이벤트만 `currency`를 `KRW`로 채운다 |
| `health_tags`, `selected_values` | 보내지 않음 | 건강 관심사는 민감할 수 있어 광고·분석 플랫폼 전송에서 제외한다 |
| `page_path`, `timestamp` | 보내지 않음 | GA4가 자동 수집한다 |

`/admin`의 QA 버그 토글은 GA4에서도 그대로 재현된다. 금액 문자열과 누락된 `currency`를 GTM에서 보정하지 않는다.

## 5. 알려진 한계

- `purchase.value`에는 배송비가 포함된다. GA4 권장 기준은 배송비 제외다.

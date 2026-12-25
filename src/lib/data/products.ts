import type { HealthTag, Product } from '@/lib/types';

// 상품 마스터 데이터 + 30초 건강 설문 추천 로직.
// Product 공통 필드는 supabase/schema.sql 시드와 같은 값이므로 한쪽만 바꾸지 않는다.

/** 상품 상세 하단에 리뷰와 함께 노출할 안내 문구 */
export const SAMPLE_REVIEW_NOTICE = '포트폴리오 데모용 예시 리뷰이며, 실제 구매 후기가 아닙니다.';

/** 건강기능식품 표시·광고 기준에 맞춘 공통 고지 문구 */
export const HEALTH_FOOD_DISCLAIMER =
  '본 제품은 질병의 예방 및 치료를 위한 의약품이 아닙니다. 개인에 따라 차이가 있을 수 있으며, 질환이 있거나 의약품을 복용 중이라면 전문가와 상담 후 섭취하세요.';

export interface ProductReview {
  id: string;
  author: string;
  ageGroup: string;
  rating: number;
  title: string;
  body: string;
  /** YYYY-MM-DD */
  date: string;
  isSubscriber: boolean;
}

export interface ProductIntake {
  /** 1일 섭취량 */
  dosage: string;
  /** 권장 섭취 시점 */
  timing: string;
  /** 섭취 팁 */
  tip: string;
  /** 1팩 기준 섭취 가능 일수 */
  daysPerPack: number;
}

export interface ProductDetail extends Product {
  intake: ProductIntake;
  /** 상품 상세의 "이런 분께 추천해요" 목록 */
  recommendReasons: string[];
  cautions: string[];
  reviews: ProductReview[];
}

export const PRODUCTS: ProductDetail[] = [
  {
    id: 'prod_b_complex',
    name: '액티브 비타민 B 콤플렉스',
    subtitle: '고함량 활력 에너지 포뮬러',
    category: '피로·활력',
    healthTags: ['fatigue', 'immunity'],
    oneTimePrice: 34000,
    subscriptionPrice: 28900,
    description: '바쁜 일상에 필요한 에너지 대사를 돕는 활성형 비타민 B군 8종을 고함량으로 담았습니다.',
    keyIngredients: ['비타민 B1 50mg', '비타민 B12', '판토텐산'],
    rating: 4.9,
    reviewCount: 342,
    badge: 'BEST',
    intake: {
      dosage: '1일 1회, 1정',
      timing: '아침 식사 직후',
      tip: '빈속에는 속이 불편할 수 있어 식후 섭취를 권장해요. 늦은 저녁보다는 오전이 좋습니다.',
      daysPerPack: 30,
    },
    recommendReasons: [
      '야근과 회의가 잦아 오후만 되면 집중이 흐트러지는 분',
      '커피로 하루를 버티고 있는 분',
      '끼니가 불규칙해 비타민 B군을 챙기기 어려운 분',
    ],
    cautions: [
      '섭취 후 소변이 노랗게 보일 수 있으며, 비타민 B2가 배출되는 자연스러운 현상입니다.',
      '다른 고함량 비타민 B군 제품과 함께 드실 때는 총 섭취량을 확인하세요.',
    ],
    reviews: [
      {
        id: 'rev_b_complex_1',
        author: '김*현',
        ageGroup: '30대',
        rating: 5,
        title: '아침 루틴으로 자리 잡았어요',
        body: '출근 전에 한 알만 챙기면 돼서 편해요. 정기구독으로 바꾸고 나서는 떨어질 걱정도 없네요.',
        date: '2026-11-28',
        isSubscriber: true,
      },
      {
        id: 'rev_b_complex_2',
        author: '박*우',
        ageGroup: '40대',
        rating: 5,
        title: '알약 크기가 적당합니다',
        body: '예전에 먹던 제품은 너무 커서 힘들었는데 이건 목 넘김이 괜찮아요. 특유의 향은 약간 있습니다.',
        date: '2026-11-09',
        isSubscriber: true,
      },
      {
        id: 'rev_b_complex_3',
        author: '이*진',
        ageGroup: '20대',
        rating: 4,
        title: '식후에 드세요',
        body: '빈속에 먹었더니 살짝 울렁거려서 아침 식사 후로 옮겼더니 괜찮아졌어요.',
        date: '2026-10-21',
        isSubscriber: false,
      },
    ],
  },
  {
    id: 'prod_lutein_eye',
    name: '루테인 지아잔틴 알티지',
    subtitle: '디지털 화면 피로 눈 건강 집중 케어',
    category: '눈 건강',
    healthTags: ['eye', 'fatigue'],
    oneTimePrice: 39000,
    subscriptionPrice: 33150,
    description: '마리골드꽃에서 얻은 루테인과 지아잔틴으로 노화로 감소할 수 있는 황반 색소 밀도 유지에 도움을 줄 수 있습니다.',
    keyIngredients: ['루테인 20mg', '지아잔틴 4mg', '아스타잔틴'],
    rating: 4.8,
    reviewCount: 218,
    badge: '추천',
    intake: {
      dosage: '1일 1회, 1캡슐',
      timing: '점심 또는 저녁 식사 직후',
      tip: '루테인은 지용성이라 지방이 포함된 식사 뒤에 드시는 것이 좋아요.',
      daysPerPack: 30,
    },
    recommendReasons: [
      '하루 8시간 이상 모니터를 보는 분',
      '잠들기 전까지 스마트폰을 손에서 놓지 못하는 분',
      '나이가 들며 황반 건강을 미리 관리하고 싶은 분',
    ],
    cautions: [
      '과다 섭취 시 일시적으로 피부가 황색으로 변할 수 있습니다.',
      '흡연자, 임산부·수유부는 섭취 전 전문가와 상담하세요.',
    ],
    reviews: [
      {
        id: 'rev_lutein_1',
        author: '최*영',
        ageGroup: '30대',
        rating: 5,
        title: '개발자 필수템으로 추천받았어요',
        body: '하루 종일 화면을 보는 일이라 챙기기 시작했습니다. 캡슐이 작아서 부담이 없어요.',
        date: '2026-12-02',
        isSubscriber: true,
      },
      {
        id: 'rev_lutein_2',
        author: '정*미',
        ageGroup: '50대',
        rating: 5,
        title: '부모님과 같이 먹어요',
        body: '성분 함량이 명확하게 적혀 있어서 골랐습니다. 60일 주기로 두 개씩 받고 있어요.',
        date: '2026-11-15',
        isSubscriber: true,
      },
      {
        id: 'rev_lutein_3',
        author: '한*수',
        ageGroup: '30대',
        rating: 4,
        title: '꾸준히 먹어보려고요',
        body: '아직 한 달 차라 더 지켜보는 중입니다. 비린 맛이 없는 점은 마음에 들어요.',
        date: '2026-10-30',
        isSubscriber: false,
      },
    ],
  },
  {
    id: 'prod_probiotics',
    name: '멀티 바이오틱스 100억',
    subtitle: '보장균수 100억 장내 밸런스 유산균',
    category: '장 건강',
    healthTags: ['gut', 'immunity'],
    oneTimePrice: 36000,
    subscriptionPrice: 30600,
    description: '프로바이오틱스 17종과 프리바이오틱스를 함께 담아 유익균 증식과 원활한 배변 활동에 도움을 줄 수 있습니다.',
    keyIngredients: ['프로바이오틱스 100억 CFU', '아연 8.5mg'],
    rating: 4.9,
    reviewCount: 415,
    badge: 'BEST',
    intake: {
      dosage: '1일 1회, 1포',
      timing: '아침 기상 직후 또는 식전',
      tip: '뜨거운 물은 피하고 미지근한 물과 함께 드세요. 개봉한 포는 바로 섭취합니다.',
      daysPerPack: 30,
    },
    recommendReasons: [
      '외식과 배달 음식이 잦아 속이 편치 않은 분',
      '배변 리듬이 일정하지 않은 분',
      '유산균과 아연을 한 번에 챙기고 싶은 분',
    ],
    cautions: [
      '항생제를 복용 중이라면 2시간 이상 간격을 두고 섭취하세요.',
      '섭취 초기에 가스가 차거나 배가 불편하면 섭취량을 줄이고, 증상이 이어지면 중단하세요.',
    ],
    reviews: [
      {
        id: 'rev_probiotics_1',
        author: '윤*아',
        ageGroup: '30대',
        rating: 5,
        title: '포 형태라 휴대가 편해요',
        body: '출장 갈 때 날짜만큼 챙겨 가면 돼서 좋아요. 요거트 맛이라 물 없이도 먹기 괜찮습니다.',
        date: '2026-12-08',
        isSubscriber: true,
      },
      {
        id: 'rev_probiotics_2',
        author: '강*호',
        ageGroup: '40대',
        rating: 5,
        title: '온 가족이 구독 중입니다',
        body: '매달 따로 주문하던 걸 정기배송으로 바꿨더니 훨씬 간편하네요. 할인 폭도 만족합니다.',
        date: '2026-11-19',
        isSubscriber: true,
      },
      {
        id: 'rev_probiotics_3',
        author: '송*희',
        ageGroup: '20대',
        rating: 4,
        title: '첫 주만 적응하면 괜찮아요',
        body: '처음 며칠은 배가 조금 부글거렸는데 일주일쯤 지나니 편하게 먹고 있어요.',
        date: '2026-10-14',
        isSubscriber: false,
      },
    ],
  },
  {
    id: 'prod_magnesium_sleep',
    name: '딥슬립 마그네슘 + 테아닌',
    subtitle: '긴장을 풀어주는 편안한 저녁 루틴',
    category: '수면·스트레스',
    healthTags: ['sleep', 'fatigue'],
    oneTimePrice: 38000,
    subscriptionPrice: 32300,
    description: '신경과 근육 기능 유지에 필요한 마그네슘에, 스트레스로 인한 긴장 완화에 도움을 줄 수 있는 L-테아닌을 더했습니다.',
    keyIngredients: ['마그네슘 315mg', 'L-테아닌 200mg', '비타민 B6'],
    rating: 4.8,
    reviewCount: 189,
    badge: 'NEW',
    intake: {
      dosage: '1일 1회, 2정',
      timing: '잠들기 1시간 전',
      tip: '저녁 카페인을 줄이고 매일 같은 시간에 드시면 루틴을 만들기 쉬워요.',
      daysPerPack: 30,
    },
    recommendReasons: [
      '누워도 머릿속이 복잡해 긴장이 풀리지 않는 분',
      '업무 스트레스로 몸이 자주 뻣뻣해지는 분',
      '카페인 없는 저녁 루틴을 만들고 싶은 분',
    ],
    cautions: [
      '마그네슘을 과다 섭취하면 묽은 변이나 설사가 생길 수 있습니다.',
      '신장 질환이 있거나 항생제·골다공증 치료제를 복용 중이라면 전문가와 상담하세요.',
    ],
    reviews: [
      {
        id: 'rev_magnesium_1',
        author: '오*석',
        ageGroup: '30대',
        rating: 5,
        title: '자기 전 루틴이 생겼어요',
        body: '스마트폰 내려놓고 이거 챙겨 먹는 걸 신호로 삼고 있어요. 하루를 마무리하는 느낌이 좋습니다.',
        date: '2026-12-11',
        isSubscriber: true,
      },
      {
        id: 'rev_magnesium_2',
        author: '임*정',
        ageGroup: '40대',
        rating: 5,
        title: '속이 편한 마그네슘',
        body: '다른 마그네슘은 배가 불편했는데 이 제품은 아직 그런 적이 없어요.',
        date: '2026-11-22',
        isSubscriber: false,
      },
      {
        id: 'rev_magnesium_3',
        author: '조*빈',
        ageGroup: '20대',
        rating: 4,
        title: '두 알이라 조금 번거로워요',
        body: '제품은 만족하는데 한 알이면 더 좋겠어요. 30일 주기로 받아보는 중입니다.',
        date: '2026-11-03',
        isSubscriber: true,
      },
    ],
  },
  {
    id: 'prod_omega3',
    name: '초임계 rTG 오메가3 1000',
    subtitle: '혈행과 건조한 눈을 함께 챙기는 오메가3',
    category: '혈행·눈',
    healthTags: ['eye', 'immunity'],
    oneTimePrice: 42000,
    subscriptionPrice: 35700,
    description: '저온 초임계 방식으로 추출한 rTG 오메가3로 혈행과 건조한 눈 개선에 도움을 줄 수 있습니다. 비타민 E를 함께 담았습니다.',
    keyIngredients: ['EPA+DHA 1000mg', '비타민 E'],
    rating: 4.7,
    reviewCount: 276,
    badge: null,
    intake: {
      dosage: '1일 1회, 2캡슐',
      timing: '식사 중 또는 식사 직후',
      tip: '직사광선을 피해 서늘한 곳에 보관하고, 개봉 후에는 가급적 빨리 드세요.',
      daysPerPack: 30,
    },
    recommendReasons: [
      '생선을 주 2회 이상 챙겨 먹기 어려운 분',
      '건조한 사무실에서 눈이 자주 뻑뻑한 분',
      '혈행 건강을 꾸준히 관리하고 싶은 분',
    ],
    cautions: [
      '항응고제·항혈소판제를 복용 중이거나 수술을 앞두고 있다면 반드시 전문가와 상담하세요.',
      '어류 유래 원료에 알레르기가 있다면 섭취를 피하세요.',
    ],
    reviews: [
      {
        id: 'rev_omega3_1',
        author: '배*준',
        ageGroup: '40대',
        rating: 5,
        title: '비린내가 거의 없어요',
        body: '오메가3 특유의 올라오는 냄새 때문에 포기했었는데 이건 식후에 먹으면 괜찮습니다.',
        date: '2026-12-05',
        isSubscriber: true,
      },
      {
        id: 'rev_omega3_2',
        author: '신*라',
        ageGroup: '30대',
        rating: 5,
        title: '루테인이랑 같이 먹어요',
        body: '설문에서 두 개를 같이 추천받아 구독 중이에요. 점심 먹고 한 번에 챙기니 편합니다.',
        date: '2026-11-12',
        isSubscriber: true,
      },
      {
        id: 'rev_omega3_3',
        author: '문*철',
        ageGroup: '50대',
        rating: 4,
        title: '캡슐이 조금 큽니다',
        body: '함량이 높아서 그런지 캡슐이 큰 편이에요. 품질은 만족합니다.',
        date: '2026-10-18',
        isSubscriber: false,
      },
    ],
  },
  {
    id: 'prod_vitamin_d',
    name: '데일리 비타민 D3 2000IU + 아연',
    subtitle: '실내 생활자를 위한 기초 면역 팩',
    category: '면역·기초',
    healthTags: ['immunity', 'sleep'],
    oneTimePrice: 26000,
    subscriptionPrice: 22100,
    description: '햇볕을 쬐는 시간이 부족한 분을 위한 비타민 D3와 정상적인 면역 기능에 필요한 아연을 담았습니다.',
    keyIngredients: ['비타민 D3 2000IU', '아연 10mg'],
    rating: 4.9,
    reviewCount: 164,
    badge: null,
    intake: {
      dosage: '1일 1회, 1정',
      timing: '아침 또는 점심 식사 직후',
      tip: '비타민 D는 지용성이라 식사와 함께 드시는 것이 좋아요.',
      daysPerPack: 30,
    },
    recommendReasons: [
      '하루 대부분을 실내에서 보내는 분',
      '환절기마다 컨디션 관리가 고민인 분',
      '영양제를 처음 시작해 기본부터 챙기고 싶은 분',
    ],
    cautions: [
      '고칼슘혈증이 있거나 의약품을 복용 중이라면 전문가와 상담하세요.',
      '아연이 포함된 다른 제품과 함께 드실 때는 총 섭취량을 확인하세요.',
    ],
    reviews: [
      {
        id: 'rev_vitamin_d_1',
        author: '서*윤',
        ageGroup: '30대',
        rating: 5,
        title: '가격 부담이 없어요',
        body: '기본 영양제로 시작하기 좋은 가격이에요. 알약이 작아서 아침에 가볍게 먹습니다.',
        date: '2026-12-09',
        isSubscriber: true,
      },
      {
        id: 'rev_vitamin_d_2',
        author: '황*규',
        ageGroup: '40대',
        rating: 5,
        title: '재택근무자에게 추천',
        body: '며칠씩 집에만 있을 때가 많아 챙기기 시작했어요. 60일 주기로 받으니 딱 맞습니다.',
        date: '2026-11-25',
        isSubscriber: true,
      },
      {
        id: 'rev_vitamin_d_3',
        author: '노*경',
        ageGroup: '20대',
        rating: 5,
        title: '첫 영양제로 골랐어요',
        body: '뭐부터 먹어야 할지 몰랐는데 설문 결과대로 골랐더니 쉬웠어요.',
        date: '2026-10-27',
        isSubscriber: false,
      },
    ],
  },
];

export function getProductById(id: string): ProductDetail | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

// ---------------------------------------------------------------------------
// 태그 기반 추천
// ---------------------------------------------------------------------------

/** 상품의 첫 번째 태그는 주력 효능이므로 보조 태그보다 높게 평가한다. */
const PRIMARY_TAG_SCORE = 40;
const SECONDARY_TAG_SCORE = 20;

function scoreByTags(product: Product, tags: HealthTag[]): number {
  return product.healthTags.reduce((score, tag, index) => {
    if (!tags.includes(tag)) return score;
    return score + (index === 0 ? PRIMARY_TAG_SCORE : SECONDARY_TAG_SCORE);
  }, 0);
}

export function recommendProductsByTags(tags: HealthTag[]): ProductDetail[] {
  if (tags.length === 0) return PRODUCTS.slice(0, 3);
  return PRODUCTS.map((product) => ({ product, score: scoreByTags(product, tags) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.product);
}

// ---------------------------------------------------------------------------
// 3단계 건강 설문 (① 고민 → ② 생활습관 → ③ 월 예산)
// ---------------------------------------------------------------------------

export type QuizLifestyleId =
  | 'overtime'
  | 'screen_time'
  | 'poor_sleep'
  | 'irregular_meals'
  | 'indoor'
  | 'low_fish';

export type QuizBudgetId = 'light' | 'standard' | 'premium';

export interface QuizOption<Id extends string = string> {
  id: Id;
  label: string;
  description: string;
}

interface QuizStepBase<Key extends string, Id extends string, Multiple extends boolean> {
  key: Key;
  title: string;
  helper: string;
  multiple: Multiple;
  options: QuizOption<Id>[];
}

export type QuizStep =
  | (QuizStepBase<'concerns', HealthTag, true> & { stepNumber: 1 })
  | (QuizStepBase<'lifestyle', QuizLifestyleId, true> & { stepNumber: 2 })
  | (QuizStepBase<'budget', QuizBudgetId, false> & { stepNumber: 3 });

export interface QuizAnswers {
  concerns: HealthTag[];
  lifestyle: QuizLifestyleId[];
  budget: QuizBudgetId;
}

export const QUIZ_STEPS: QuizStep[] = [
  {
    stepNumber: 1,
    key: 'concerns',
    title: '요즘 가장 신경 쓰이는 건강 고민은 무엇인가요?',
    helper: '해당하는 항목을 모두 골라주세요.',
    multiple: true,
    options: [
      { id: 'fatigue', label: '피로·활력', description: '자도 자도 개운하지 않아요' },
      { id: 'eye', label: '눈 건강', description: '눈이 뻑뻑하고 쉽게 피로해요' },
      { id: 'gut', label: '장 건강', description: '속이 더부룩하고 리듬이 불규칙해요' },
      { id: 'sleep', label: '수면·스트레스', description: '긴장이 풀리지 않고 뒤척여요' },
      { id: 'immunity', label: '면역·기초', description: '환절기마다 컨디션이 떨어져요' },
    ],
  },
  {
    stepNumber: 2,
    key: 'lifestyle',
    title: '평소 생활습관을 알려주세요',
    helper: '수면과 식습관을 포함해 나와 비슷한 항목을 모두 골라주세요.',
    multiple: true,
    options: [
      { id: 'overtime', label: '야근이 잦아요', description: '주 2회 이상 늦게까지 일해요' },
      { id: 'screen_time', label: '화면을 오래 봐요', description: '하루 8시간 이상 모니터나 스마트폰을 봐요' },
      { id: 'poor_sleep', label: '수면이 부족해요', description: '하루 6시간 미만으로 자거나 자주 깨요' },
      { id: 'irregular_meals', label: '식사가 불규칙해요', description: '끼니를 거르거나 배달·외식이 잦아요' },
      { id: 'indoor', label: '주로 실내에 있어요', description: '햇볕을 쬐는 시간이 30분도 안 돼요' },
      { id: 'low_fish', label: '생선을 잘 안 먹어요', description: '생선 섭취가 주 1회 이하예요' },
    ],
  },
  {
    stepNumber: 3,
    key: 'budget',
    title: '한 달 영양제 예산은 어느 정도가 편하신가요?',
    helper: '정기구독 15% 할인가를 기준으로 구성해 드려요.',
    multiple: false,
    options: [
      { id: 'light', label: '4만 원 이하', description: '꼭 필요한 한 가지만' },
      { id: 'standard', label: '7만 원 이하', description: '핵심 두 가지 조합' },
      { id: 'premium', label: '11만 원 이하', description: '세 가지로 꼼꼼하게' },
    ],
  },
];

export const QUIZ_BUDGET_LIMITS: Record<QuizBudgetId, number> = {
  light: 40000,
  standard: 70000,
  premium: 110000,
};

/** 생활습관 응답별 상품 가점과, 결과 화면에 보여줄 추천 이유 */
const LIFESTYLE_RULES: Record<
  QuizLifestyleId,
  { tag: HealthTag; boosts: Record<string, { score: number; reason: string }> }
> = {
  overtime: {
    tag: 'fatigue',
    boosts: {
      prod_b_complex: { score: 25, reason: '야근이 잦은 일상에 필요한 에너지 대사 비타민 B군을 채워줘요.' },
      prod_magnesium_sleep: { score: 10, reason: '늦은 업무 뒤 긴장을 푸는 저녁 루틴에 어울려요.' },
    },
  },
  screen_time: {
    tag: 'eye',
    boosts: {
      prod_lutein_eye: { score: 25, reason: '화면을 오래 보는 분의 황반 색소 밀도 유지에 도움을 줄 수 있어요.' },
      prod_omega3: { score: 10, reason: '건조한 눈이 신경 쓰이는 분께 권하는 오메가3예요.' },
    },
  },
  poor_sleep: {
    tag: 'sleep',
    boosts: {
      prod_magnesium_sleep: { score: 25, reason: '잠들기 전 긴장 완화를 돕는 테아닌과 마그네슘 조합이에요.' },
      prod_b_complex: { score: 10, reason: '잠이 부족한 날의 활력 관리를 함께 챙길 수 있어요.' },
    },
  },
  irregular_meals: {
    tag: 'gut',
    boosts: {
      prod_probiotics: { score: 25, reason: '불규칙한 식사로 흐트러지기 쉬운 장 환경을 챙겨줘요.' },
      prod_b_complex: { score: 10, reason: '끼니를 거르면 부족해지기 쉬운 비타민 B군을 보충해요.' },
    },
  },
  indoor: {
    tag: 'immunity',
    boosts: {
      prod_vitamin_d: { score: 25, reason: '햇볕을 쬐는 시간이 짧은 분께 필요한 비타민 D를 채워줘요.' },
    },
  },
  low_fish: {
    tag: 'immunity',
    boosts: {
      prod_omega3: { score: 25, reason: '생선으로 채우기 어려운 EPA와 DHA를 보충할 수 있어요.' },
    },
  },
};

const TAG_REASONS: Record<HealthTag, string> = {
  fatigue: '선택하신 피로·활력 고민에 맞춘 구성이에요.',
  eye: '선택하신 눈 건강 고민에 맞춘 구성이에요.',
  gut: '선택하신 장 건강 고민에 맞춘 구성이에요.',
  sleep: '선택하신 수면·스트레스 고민에 맞춘 구성이에요.',
  immunity: '선택하신 면역·기초 고민에 맞춘 구성이에요.',
};

export interface QuizRecommendationItem {
  product: ProductDetail;
  score: number;
  /** 결과 화면에 노출할 개인화 추천 이유 (1~3개) */
  reasons: string[];
}

export interface QuizRecommendation {
  /** 예산 안에서 구성한 맞춤 팩. 일괄 장바구니 담기 대상 */
  items: QuizRecommendationItem[];
  /** 점수는 있지만 예산을 넘어 제외된 상품. 추가 제안용 */
  alternatives: QuizRecommendationItem[];
  /** quiz_completed 이벤트와 updateUserHealthTags()에 넘길 태그 */
  healthTags: HealthTag[];
  budgetLimit: number;
  monthlyTotal: number;
  oneTimeTotal: number;
  /** 단품 구매 대비 정기구독 절약액 */
  monthlySavings: number;
}

/** 설문 응답에 대한 상품별 점수와 추천 이유. 점수 내림차순. */
export function scoreProductsForQuiz(
  answers: Pick<QuizAnswers, 'concerns' | 'lifestyle'>,
): QuizRecommendationItem[] {
  return PRODUCTS.map((product) => {
    const reasons: string[] = [];
    let score = scoreByTags(product, answers.concerns);

    for (const id of answers.lifestyle) {
      const boost = LIFESTYLE_RULES[id].boosts[product.id];
      if (!boost) continue;
      score += boost.score;
      reasons.push(boost.reason);
    }
    for (const tag of product.healthTags) {
      if (answers.concerns.includes(tag)) reasons.push(TAG_REASONS[tag]);
    }

    return { product, score, reasons: reasons.slice(0, 3) };
  }).sort((a, b) => b.score - a.score);
}

/** 설문 응답 → 예산 안의 맞춤 팩. 항상 1개 이상을 추천한다. */
export function getQuizRecommendation(answers: QuizAnswers): QuizRecommendation {
  const budgetLimit = QUIZ_BUDGET_LIMITS[answers.budget];
  const scored = scoreProductsForQuiz(answers);
  const matched = scored.filter((item) => item.score > 0);
  // 고민·습관을 하나도 고르지 않은 경우: 가장 기본이 되는 베스트 상품으로 구성
  const candidates =
    matched.length > 0
      ? matched
      : scored
          .filter((item) => item.product.badge === 'BEST')
          .map((item) => ({ ...item, reasons: ['ToYak에서 가장 많이 선택하는 기본 영양제예요.'] }));

  const items: QuizRecommendationItem[] = [];
  const alternatives: QuizRecommendationItem[] = [];
  let monthlyTotal = 0;
  for (const item of candidates) {
    if (monthlyTotal + item.product.subscriptionPrice <= budgetLimit) {
      items.push(item);
      monthlyTotal += item.product.subscriptionPrice;
    } else {
      alternatives.push(item);
    }
  }

  const oneTimeTotal = items.reduce((sum, item) => sum + item.product.oneTimePrice, 0);
  const healthTags =
    answers.concerns.length > 0
      ? [...answers.concerns]
      : [...new Set(answers.lifestyle.map((id) => LIFESTYLE_RULES[id].tag))];

  return {
    items,
    alternatives,
    healthTags,
    budgetLimit,
    monthlyTotal,
    oneTimeTotal,
    monthlySavings: oneTimeTotal - monthlyTotal,
  };
}

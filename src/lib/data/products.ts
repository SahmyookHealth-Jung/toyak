import type { HealthTag, Product } from '@/lib/types';

// Contract stub — Claude Code will enrich product details, recommendations & quiz logic here.

export const PRODUCTS: Product[] = [
  {
    id: 'prod_b_complex',
    name: '액티브 비타민 B 콤플렉스',
    subtitle: '고함량 활력 에너지 포뮬러',
    category: '피로·활력',
    healthTags: ['fatigue', 'immunity'],
    oneTimePrice: 34000,
    subscriptionPrice: 28900,
    description: '바쁜 직장인의 만성 피로 회복을 위한 활성형 비타민 B군 8종 고함량 설계.',
    keyIngredients: ['비타민 B1 50mg', '비타민 B12', '판토텐산'],
    rating: 4.9,
    reviewCount: 342,
    badge: 'BEST',
  },
  {
    id: 'prod_lutein_eye',
    name: '루테인 지아잔틴 알티지',
    subtitle: '디지털 화면 피로 눈 건강 집중 케어',
    category: '눈 건강',
    healthTags: ['eye', 'fatigue'],
    oneTimePrice: 39000,
    subscriptionPrice: 33150,
    description: '황반 색소 밀도 유지에 도움을 주는 마리골드꽃 추출 루테인+지아잔틴 복합 포뮬러.',
    keyIngredients: ['루테인 20mg', '지아잔틴 4mg', '아스타잔틴'],
    rating: 4.8,
    reviewCount: 218,
    badge: '추천',
  },
  {
    id: 'prod_probiotics',
    name: '멀티 바이오틱스 100억',
    subtitle: '보장균수 100억 장내 밸런스 유산균',
    category: '장 건강',
    healthTags: ['gut', 'immunity'],
    oneTimePrice: 36000,
    subscriptionPrice: 30600,
    description: '위산에 강한 특허 코팅 프로바이오틱스 17종과 프리바이오틱스 신바이오틱스 배합.',
    keyIngredients: ['프로바이오틱스 100억 CFU', '아연 8.5mg'],
    rating: 4.9,
    reviewCount: 415,
    badge: 'BEST',
  },
  {
    id: 'prod_magnesium_sleep',
    name: '딥슬립 마그네슘 + 테아닌',
    subtitle: '긴장 완화 & 깊은 수면 리듬 케어',
    category: '수면·스트레스',
    healthTags: ['sleep', 'fatigue'],
    oneTimePrice: 38000,
    subscriptionPrice: 32300,
    description: '흡수율 높은 글리시네이트 마그네슘과 스트레스 완화 L-테아닌의 야간 전용 설계.',
    keyIngredients: ['마그네슘 315mg', 'L-테아닌 200mg', '비타민 B6'],
    rating: 4.8,
    reviewCount: 189,
    badge: 'NEW',
  },
  {
    id: 'prod_omega3',
    name: '초임계 rTG 오메가3 1000',
    subtitle: '혈행 개선 & 건조한 눈 케어',
    category: '혈행·눈',
    healthTags: ['eye', 'immunity'],
    oneTimePrice: 42000,
    subscriptionPrice: 35700,
    description: '저온 초임계 추출로 산패 걱정을 줄인 고순도 rTG 오메가3 + 비타민E.',
    keyIngredients: ['EPA+DHA 1000mg', '비타민 E'],
    rating: 4.7,
    reviewCount: 276,
    badge: null,
  },
  {
    id: 'prod_vitamin_d',
    name: '데일리 비타민 D3 2000IU + 아연',
    subtitle: '실내 생활자를 위한 기초 면역 팩',
    category: '면역·기초',
    healthTags: ['immunity', 'sleep'],
    oneTimePrice: 26000,
    subscriptionPrice: 22100,
    description: '햇빛 노출이 적은 현대인을 위한 고흡수 활성 비타민 D3와 정상 면역 기능 아연.',
    keyIngredients: ['비타민 D3 2000IU', '아연 10mg'],
    rating: 4.9,
    reviewCount: 164,
    badge: null,
  },
];

export function getProductById(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export function recommendProductsByTags(tags: HealthTag[]): Product[] {
  if (tags.length === 0) return PRODUCTS.slice(0, 3);
  return [...PRODUCTS]
    .map((product) => ({
      product,
      score: product.healthTags.filter((t) => tags.includes(t)).length,
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.product);
}

export const examples = [
  { label: '연도별 장르 비율', question: '2025년과 2026년 연예인 공연 중에서 각 장르가 전체에서 차지하는 비율을 제시해줘', kind: 'artistGenreShare', years: [2025, 2026], days: [] },
  { label: '두 해 모두 출연한 연예인', question: '2025년과 2026년 두 해 모두 공연한 연예인은 누구야?', kind: 'returning', years: [], days: [] },
  { label: '연예인 섭외 유형 비교', question: '2025년과 2026년의 연예인 섭외 유형을 비교해줘.', kind: 'artists', years: [2025, 2026], days: [] },
  { label: '2026년 2일차 학생 공연', question: '2026년 2일차에 공연한 학생단체는 어디야?', kind: 'studentStages', years: [2026], days: [2] },
  { label: '2025년 조직 부스', question: '2025년에는 어떤 조직이 부스를 운영했어?', kind: 'organizations', years: [2025], days: [] },
  { label: '2026년 3일차 학생 부스', question: '2026년 3일차에 부스를 운영한 학생단체는 어디야?', kind: 'studentBooths', years: [2026], days: [3] },
] satisfies { label: string; question: string; kind: 'returning' | 'artists' | 'artistGenreShare' | 'studentStages' | 'organizations' | 'studentBooths'; years: number[]; days: number[] }[];

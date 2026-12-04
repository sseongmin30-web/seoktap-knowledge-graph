export const examples = [
  { label: '무대·부스 재참여율', question: '무대재참여율과 부스 재참여율을 비교해줘', kind: 'returnRates', years: [], days: [] },
  { label: '두 해 연속 부스를 연 단체', question: '두 해 연속으로 부스 연 단체는?', kind: 'returningBooths', years: [], days: [] },
  { label: '일자별 부스 운영', question: '일자별 부스 운영 관계 수에 대해 알려줄래', kind: 'boothDays', years: [], days: [] },
  { label: '외부 조직 산업군 비율', question: '부스 운영 중 조직의 산업군 비율에 대해 알려줄래', kind: 'industryShare', years: [], days: [] },
  { label: '부스 운영 유형', question: '부스 운영 유형에 대해 알려줘', kind: 'boothOverview', years: [], days: [] },
  { label: '두 해 연속 공연한 학생팀', question: '학생공연 중 두 해 연속 무대에 선 팀에 대해 알려줄래', kind: 'returningStudents', years: [], days: [] },
  { label: '연도별 장르 비율', question: '2025년과 2026년 연예인 공연 중에서 각 장르가 전체에서 차지하는 비율을 제시해줘', kind: 'artistGenreShare', years: [2025, 2026], days: [] },
  { label: '두 해 모두 출연한 연예인', question: '2025년과 2026년 두 해 모두 공연한 연예인은 누구야?', kind: 'returning', years: [], days: [] },
  { label: '연예인 섭외 유형 비교', question: '2025년과 2026년의 연예인 섭외 유형을 비교해줘.', kind: 'artists', years: [2025, 2026], days: [] },
  { label: '2026년 2일차 학생 공연', question: '2026년 2일차에 공연한 학생단체는 어디야?', kind: 'studentStages', years: [2026], days: [2] },
  { label: '2025년 조직 부스', question: '2025년에는 어떤 조직이 부스를 운영했어?', kind: 'organizations', years: [2025], days: [] },
  { label: '2026년 3일차 학생 부스', question: '2026년 3일차에 부스를 운영한 학생단체는 어디야?', kind: 'studentBooths', years: [2026], days: [3] },
] satisfies { label: string; question: string; kind: 'returnRates' | 'returningBooths' | 'boothDays' | 'industryShare' | 'boothOverview' | 'returningStudents' | 'returning' | 'artists' | 'artistGenreShare' | 'studentStages' | 'organizations' | 'studentBooths'; years: number[]; days: number[] }[];

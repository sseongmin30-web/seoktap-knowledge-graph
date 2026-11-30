# 석탑대동제 지식그래프

고려대학교 디지털인문학응용 D팀의 2025·2026 석탑대동제 GraphRAG 앱입니다. Gemini가 질문을 검색 조건으로 해석하면 서버가 매개변수화된 읽기 전용 Cypher로 AuraDB를 조회합니다. 질문에 대한 답변, 결과 표, 그래프를 순서대로 보여주며 조회 기록 JSON과 실행한 Cypher를 확인할 수 있습니다.

## 로컬 실행

이 폴더에서 `npm ci`를 실행한 뒤 `.env.example`을 참고해 `.env.local`에 실제 값을 설정합니다.

```bash
npm run dev
```

개발 서버가 출력하는 로컬 주소에 접속합니다.

## Vercel 배포 설정

1. 앱 소스와 잠금 파일을 GitHub 저장소에 반영한 상태에서 Vercel의 **Add New Project**로 가져옵니다. 프로젝트 상위 폴더를 Git 루트로 쓰는 현재 구조에서는 **Root Directory**를 `dh_project`로 지정합니다.
2. **Framework Preset**은 Next.js를 선택합니다. 설치 명령, 빌드 명령, 출력 경로는 자동 감지 기본값을 사용합니다. Node.js 버전은 **24.x**를 사용합니다.
3. **Settings → Environment Variables**에 아래 환경변수 4개를 등록합니다. 검증용 배포가 필요한 경우 Preview에도 등록합니다. 민감한 값은 Vercel의 Sensitive 설정을 사용합니다.
4. 배포 후 추천 질문 ‘두 해 모두 출연한 연예인’으로 AuraDB 조회를, 자유 질문으로 Gemini 연결을 확인합니다. 이어서 답변과 결과 표, 그래프를 확인합니다. 환경변수를 나중에 수정하면 다시 배포합니다.

| 이름 | 용도 |
| --- | --- |
| `NEO4J_URI` | AuraDB 연결 주소 |
| `NEO4J_USERNAME` | AuraDB 사용자 이름 |
| `NEO4J_PASSWORD` | AuraDB 비밀번호 |
| `GEMINI_API_KEY` | Gemini 질의 분류용 API 키 |

앱은 기본적으로 AuraDB 계정의 홈 데이터베이스를 조회합니다. 다른 데이터베이스를 사용해야 할 때만 `NEO4J_DATABASE`를 추가합니다.

`uploads/`, `.env.local`, Neo4j 접속 정보 파일과 로컬 MCP 설정은 Git 및 Vercel 배포 대상에서 제외합니다. 환경변수 값은 서버에서 사용합니다.

- [Vercel 프로젝트 루트 설정](https://vercel.com/docs/builds/configure-a-build)
- [Vercel 환경변수 설정](https://vercel.com/docs/environment-variables)

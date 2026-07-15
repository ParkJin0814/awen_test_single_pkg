# AWEN Single-Pkg Repro — 프론트+백엔드 단일 package.json 분석 실패 재현

AWEN build-agent가 **프론트엔드와 백엔드가 하나의 `package.json`을 공유하는 구조**를 만났을 때
루트를 프론트로 오인해 `ARTIFACT_MISSING`으로 분석 실패하는 상황을 재현하는 프로젝트입니다.

정상 동작 버전은 `../awen_test_ws_chat` 참고. 이 프로젝트는 **의도적으로 실패하도록** 구성했습니다.

## 정상 프로젝트와의 차이

| 항목 | 정상 (`awen_test_ws_chat`) | 이 프로젝트 (재현) |
|------|---------------------------|--------------------|
| `package.json` 개수 | 2개 (루트 = 백엔드, `client/` = 프론트) | **1개 (루트 하나로 통합)** |
| 프론트 위치 | `client/` | 루트 (`src/`, `vite.config.js`, `index.html`) |
| build 산출물 | `client/dist` | 루트 `dist` |
| vite/react 의존성 | `client/package.json` 안에만 | **루트 `package.json`에 express/ws와 함께** |

## 디렉터리 구조

```
awen_test_single_pkg/
├── package.json        # ← 단일. express/ws + vite/react 혼합 (실패 원인)
├── vite.config.js
├── index.html
├── src/                # 프론트 (React)
│   ├── main.jsx
│   ├── App.jsx
│   └── index.css
└── server/             # 백엔드 (Express + ws)
    ├── index.js
    └── chat.js
```

## 실패 메커니즘

1. AWEN build-agent가 프로젝트 루트의 `package.json`을 스캔한다.
2. 루트에서 `vite` / `react` 의존성을 발견 → **루트를 프론트엔드(web)로 판단**한다.
3. 하지만 실제 서비스 타입은 `was`(Node.js 백엔드)이고, 프론트 산출물의 위치·구성이
   에이전트가 기대하는 형태와 어긋나 analyze 단계에서 산출물을 못 찾는다.
4. → **`ARTIFACT_MISSING`** 로 배포 분석 실패.

> 정상 버전은 프론트를 `client/`로 분리해서, 에이전트가 `client/`를 프론트로 탐지하고
> `client/dist`를 산출물로 사용하기 때문에 이 충돌이 발생하지 않는다.

## 로컬 실행 (로컬에서는 정상 동작함)

로컬에서는 잘 돌아간다. 문제는 **AWEN 배포 분석 단계**에서만 드러난다.

```powershell
cd C:\Users\isklk\Desktop\work\3vi\infrastudy\projects\awen_test_single_pkg
npm install
npm run dev
```

- 프론트: http://localhost:5173
- API/WS: http://localhost:3000

배포와 동일하게:

```powershell
npm run build   # → 루트 dist/ 생성
npm start       # → http://localhost:3000
```

## AWEN 호스팅 배포 (실패 확인용)

| 항목 | 값 |
|------|-----|
| 서비스 타입 | `was` |
| WAS 종류 | `nodejs` |
| Node 버전 | `20` 또는 `22` |
| 시작 명령 | `npm start` |

이 설정으로 배포하면 build-agent가 루트를 프론트로 오인 → `ARTIFACT_MISSING` 발생을 확인할 수 있다.

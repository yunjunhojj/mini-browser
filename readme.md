# 커리큘럼(8주 로드맵)

각 주차는 “강의(개념) → 라이브코딩(스켈레톤) → 실습/퀘스트 → 과제/테스트” 구조로 설계합니다.

## 1주차: 프로젝트 골격 & URL/HTTP

- 개념: 브라우저 파이프라인 (네트워크→파싱→스타일→레이아웃→페인팅→컴포지팅→인터랙션), URL/스킴, HTTP GET, 기본 캐시 개념
- 실습: fetch(url)로 HTML 문자열 받아오기, 리포 구조 생성

```
/packages/core   # 파서/DOM/스타일/레이아웃/페인터
/apps/cli        # CLI 렌더러 (PNG 출력)
/apps/gui        # Electron + <canvas> 렌더러(선택)
```

- 과제: 간단한 HTML을 받아 파일로 저장, 네트워크/디스크 캐시 레이어 초안

## 2주차: HTML 토크나이저 & 파서(부분 집합)

- 개념: 토큰 타입(Text, StartTag, EndTag, Attr…), 파서 상태기계, 에러 복구의 아이디어
- 실습: 토큰 스트림 → 트리 구성(간단한 DOM)
- 과제: <div>, <p>, <span>, <style>, <script> 최소 지원. 잘못된 중첩 복구 규칙 일부 적용

## 3주차: CSS 파싱 & 스타일 캐스케이딩

- 개념: 선택자(태그/클래스/ID), 특이성(specificity), 상속, 초기값
- 실습: CSS 토큰화 → 룰셋 파싱 → 매칭 → StyleResolver로 ComputedStyle 생성
- 과제: 속성 부분집합(display: block|inline, margin/padding/border, color, background, font-size, width/height)

## 4주차: 레이아웃 시스템(블록/인라인 BFC 최소 구현)

- 개념: 컨텐트/패딩/보더/마진 박스, 라인박스, 텍스트 측정, 흐름 기반 레이아웃
- 실습: LayoutTree 생성, 높이/너비 계산, 줄바꿈 알고리즘(간단화)
- 과제: 테스트 페이지 3종(순수 블록, 인라인 텍스트, 중첩 박스) 픽셀 근사 스냅샷 비교

## 5주차: 페인팅 & 디스플레이라스트

- 개념: z-order, 페인팅 순서, 디스플레이라스트(display list)와 래스터라이즈
- 실습: Painter가 <canvas> 또는 node-canvas에 사각형/텍스트/보더 그리기
- 과제: 스크롤 컨테이너(clip), 리페인트 영역 계산(간소화)

## 6주차: 자바스크립트 미니 인터프리터(표현식/문)

- 개념: 렉서/파서(Expr/Stmt), AST, 실행 컨텍스트/환경 레코드, 콜스택
- 실습: let/const, 숫자/문자열/불리언, 산술/비교, if/while/for(간소화), function 호출
- 과제: console.log, alert 바인딩. <script> 실행 시점(파서 블로킹 vs. 지연) 옵션 실험

## 7주차: DOM 바인딩 & 이벤트 루프(기본)

- 개념: DOM API 부분집합(document.createElement/appendChild/querySelector), 이벤트 모델(캡처/버블 간소화), 타이머 큐
- 실습: JS에서 DOM 수정 → 스타일/레이아웃/페인트 파이프라인 재실행(reflow/repaint)
- 과제: addEventListener('click'), setTimeout 구현, 간단한 폼/버튼 데모 페이지 동작

## 8주차: 보안/네트워킹·성능·마무리 데모

- 개념: Same-Origin(개념적), 기본 CORS, 리소스 캐시 정책, 에러 복구 전략
- 실습: 탭/히스토리(스택)·주소창·뒤로가기, 간단한 개발자 콘솔(로그 패널)
- 데모데이: 기능 체크리스트 통과, 코드리딩/성능측정(프레임 타임/리페인트 수)

⸻

최소 사양(지원할 서브셋)

- HTML 태그: html, head, body, div, p, span, h1-h3, a, img(고정 크기), style, script, button, input(text)
- CSS: 선택자(tag, .class, #id, 후손), display, margin/padding/border, color/background, font-size, width/height, text-align
- JS: let/const, function/call/return, 산술/비교/if/while, console.log, alert, setTimeout, DOM API 일부, 이벤트 리스너(클릭)

# TransMed — iPad용 의학 PDF 하이브리드 번역 웹앱

업로드한 영어 의학 PDF를 **의학용어는 영어 원어 그대로, 나머지 서술은 자연스러운
한국어로** 번역해 주는 정적 웹앱입니다. 별도 설치 없이 iPad Safari에서 웹페이지로
바로 사용할 수 있습니다.

## 동작 방식

- PDF 텍스트 추출은 [pdf.js](https://mozilla.github.io/pdf.js/)로 **브라우저(클라이언트)에서** 처리합니다. 파일이 서버로 업로드되지 않습니다.
- 번역은 [Anthropic Messages API](https://docs.claude.com/en/api/messages)를 브라우저에서 직접 호출해 수행합니다. 본인의 Anthropic API Key가 필요합니다.
- API Key는 이 기기의 브라우저 로컬 저장소(`localStorage`)에만 저장되며, Anthropic API 서버로만 직접 전송됩니다. 별도 백엔드 서버는 없습니다.
- 번역 규칙(의학용어 영어 유지, 방향 용어 한글 병기, 인용·캡션·약어 형식 유지 등)은 `transmed` 스킬의 규칙을 그대로 반영했습니다.

## iPad에서 사용하는 방법

### 방법 A — GitHub Pages로 호스팅 (추천)

1. 이 저장소의 GitHub 저장소 설정에서 **Settings → Pages**로 이동해 Pages를 활성화합니다 (Source: 배포할 브랜치의 루트 디렉터리).
2. 배포된 URL(예: `https://<사용자명>.github.io/<저장소명>/`)을 iPad Safari에서 엽니다.
3. Safari 공유 버튼 → **"홈 화면에 추가"**를 누르면 아이콘이 생성되어 앱처럼 실행할 수 있습니다.
4. 처음 열면 우측 상단 **⚙️ 설정**에서 Anthropic API Key를 입력하고 저장합니다.
5. **📄 PDF 선택**으로 번역할 PDF를 업로드합니다 (Files 앱, iCloud Drive 등에서 선택 가능).
6. 페이지별로 **번역** 버튼을 누르거나 **전체 페이지 번역**을 눌러 한 번에 처리합니다.
7. 결과는 원문/번역이 나란히 표시되며, **복사** 버튼으로 텍스트를 복사하거나 **🖨️ 인쇄 / PDF로 저장**으로 iPad의 공유 시트를 통해 PDF로 저장할 수 있습니다.

### 방법 B — 같은 와이파이에서 로컬 서버로 미리보기

개발용 PC/Mac에서:

```bash
cd hello-world
python3 -m http.server 8000
```

같은 와이파이에 연결된 iPad의 Safari에서 `http://<PC의 IP>:8000` 으로 접속합니다.

## 주의 사항

- 이 앱은 정적 파일(HTML/CSS/JS)만으로 동작하며 별도 빌드 과정이 없습니다.
- PDF 텍스트 추출은 텍스트 레이어가 있는 PDF에서만 동작합니다. 스캔 이미지로만 된 PDF는 OCR이 필요합니다.
- 번역은 페이지 단위로 원문 그대로(생략·요약 없이) 처리되며, 필요하면 개별 페이지만 다시 번역할 수 있습니다.
- API 사용량은 사용자의 Anthropic 계정 요금제에 따라 과금됩니다.

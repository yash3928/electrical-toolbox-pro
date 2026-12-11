# Financial Toolbox Pro v5

## 구성 파일
- `Code.gs`: Google Apps Script에 붙여넣는 서버 코드
- `index.html`: GitHub Pages 저장소에 올리는 웹 화면

## 설치 순서
1. 구글시트 열기
2. 확장 프로그램 → Apps Script
3. 기본 코드를 모두 지우고 `Code.gs` 내용을 붙여넣기
4. 저장
5. 배포 → 새 배포 → 유형: 웹 앱
6. 실행 사용자: 나
7. 액세스 권한: 모든 사용자
8. 배포 후 생성된 Web app URL 복사
9. GitHub Pages 저장소에 `index.html` 업로드
10. 웹페이지에서 Apps Script 웹앱 URL 입력 후 불러오기

## 반영 내용
- `예산` 시트: 월별 수입, 고정비, 투자, 잉여
- `가계부` 시트: 월별 분류/내역/지출액/결제자
- `가계부잔액` 시트: 식비/생필품/비상금 잔액
- 투자/주식/ETF/코인/청약/적금/CMA/ISA/연금/배당 등은 투자 파트로 별도 분류

[v1.4.6 아이콘 경로 수정]
- 아이콘 파일은 저장소 루트에 있으므로 index.html과 manifest의 icons/ 경로를 루트 경로로 수정했습니다.
- iPhone에서는 기존 홈 화면 바로가기를 삭제한 후 Safari 페이지를 완전히 새로 열어 다시 홈 화면에 추가해야 합니다.


v1.4.7: 앱 아이콘 내부 문구와 홈 화면 표시 이름을 dzzhzz로 변경했습니다.


[v10.8.0 전기계산기 추가]
- 단상/삼상 부하전류 계산기
- 전선 허용전류 보정 검토 및 Ib ≤ In ≤ Iz 확인
- 3상 전류 불평형률 계산기
- 기존 tariff.json / TARIFFS DB를 재사용한 월간 전력요금 간편 계산기
- KEC 공사방법 선택 및 온도·집합·기타 보정계수 입력
- 주의: CABLES의 기존 허용전류는 간편 참고 DB이며 KEC 공사방법별 원표가 아님. 기준 Iz 및 보정계수는 현행 KEC/KS 표와 제조사 자료 확인 후 입력 필요.


[v10.9.0 전력량 계산기 및 데이터 검토]
- 전기요금 계산기 패널을 전력량(kWh) 계산기로 교체
- 계산 모드: 소비전력(kW), 전압·전류, 전력량계 지침 차이
- 일간/월간/연간 사용량 환산
- 전력량계 배율(CT/PT 등) 반영
- KEC 최신 확인 메타데이터: 기후에너지환경부 공고 제2025-227호, 2026-01-05 시행
- 허용전류 계산기는 KEC/KS 원표의 기준 Iz 및 보정계수 수동 입력 방식으로 보수화
- 기존 CABLES 허용전류 숫자는 KEC 공사방법별 원표와 교차검증되지 않아 자동 선정에서 제외
- tariff.json 34개 값은 2026-06-01로 표기되어 있으나 KEPCO 공개 페이지와 전수 대조가 완료되지 않아 참고 데이터 상태로 표시. 요금 계산기 제거 후 요금표 관리 기능은 유지.

데이터 출처/현행화 참고:
- KEA KEC 공고 목록(최신 확인): https://kec.kea.kr/sub_tech/regulation_all.php
- KEC 공고 제2025-227호(2026-01-05 시행): 전기차 충전장치 관련 개정. 허용전류표 숫자 자체의 개정으로 오인하지 말 것.
- KEC 232.5.2는 KS C IEC 60364-5-52 부속서 A/B 및 설치조건에 따른 허용전류 적용 근거.
- KEC 핸드북 e-Book(공식): https://kec.kea.kr/sub_tech/regulation_book.php?cate=2024-2-S&mode=ebook
- KEPCO 전기공급약관 별표1: https://cyber.kepco.co.kr/ckepco/front/jsp/CY/D/C/CYDCHP00401.jsp
- 전력요금표 데이터는 최신 공식 원문과 전수 검증 전이므로 tariff.json의 검증 상태를 partial_verification_required로 표시.

[v10.58.2 설정 변경 잠금·암호 해제 안내 보강]
- LS 인버터 SV-iG5A, iS7, S100, H100, G100 모델별로 설정 변경 잠금/키 조작 제한 확인 안내를 추가.
- iS7(CNF-52/CNF-53), S100(CNF-51/CNF-52), G100(dr.94/dr.95)은 제조사 매뉴얼에 확인되는 코드와 해제 순서를 구분해 표기.
- H100의 DRV-05는 HAND-OFF-AUTO 키 조작 잠금이며 파라미터 암호 잠금과 다르다는 점을 명시.
- SV-iG5A는 현재 등록 자료에서 파라미터 암호 잠금 코드를 확인하지 못해 타 모델 코드/비밀번호를 적용하지 않도록 안내.
- LS ELECTRIC DMPi EOCR에 P-99 → P-00 → ENTER 설정 변경 허용 절차와 약 10분 미조작 시 재입력 조건을 추가.
- 암호 분실 시 임의 초기화/기본 비밀번호 추정 금지, 모델별 명판·매뉴얼 확인 및 외부 RUN 신호 OFF 안전 주의 추가. 기존 데이터·사진·기능은 유지.

[v10.34.0 분류 순서 변경 기능]
- 전기 자재 목록의 각 분류 오른쪽에 위/아래 이동 버튼 추가.
- 분류 순서를 Firestore catalogSettings/main 문서에 저장하여 다른 기기와 실시간 공유.
- 기존 자재 문서, 사진, 분류명은 변경하거나 삭제하지 않음.
- 검색/분류 필터 상태에서는 표시 중인 분류를 기준으로 순서 변경.

[v10.33.0 - Firebase 결제 없는 사진 공유]
- Firebase Storage SDK 및 Storage 업로드 기능 제거. Storage/Blaze 결제 계정 없이 운영하도록 변경.
- 자재 사진을 브라우저에서 JPEG로 자동 압축한 뒤 Firestore 자재 문서에 직접 저장.
- Firestore 문서 1MiB 제한을 고려해 사진 데이터 문자열을 약 650KB 이하로 제한.
- 기존 기기의 localStorage에 남아 있는 사진은 클라우드 자료에 사진이 없거나 이전 Storage URL인 경우 Firestore로 복구.
- 사진은 자재 문서와 함께 실시간 동기화되어 다른 기기에서도 표시.
- 주의: Firestore 무료 할당량(저장 1GiB, 읽기 50,000회/일, 쓰기 20,000회/일, 삭제 20,000회/일, 송신 10GiB/월)을 초과하면 Spark 요금제에서는 해당 서비스가 제한될 수 있음.
- Firestore 문서당 최대 크기는 1MiB. 사진이 큰 경우 자동 압축하며, 너무 큰 사진은 등록 오류 안내.
- Storage에만 존재하고 원본 브라우저에도 남아 있지 않은 기존 사진은 자동 복구할 수 없음.
- 적용: GitHub 저장소에 압축 파일 내부의 파일 전체를 기존 파일과 교체 업로드. Firebase Storage Rules는 더 이상 사용하지 않음. Firestore Rules는 기존 앱의 공유 방식에 맞게 설정 유지.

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

[v10.10.0 추가사항]
- 기존 통합 자재선정은 유지하고, 차단기·전선/케이블·압착단자·단자대·전선관/부속 개별 선정 메뉴 추가.
- 한전 요금표 관리에 계약종별 분류/검색, 기본요금, 계절별 및 시간대별 전력량요금 조회 기능 추가.
- 기존 tariff.json의 공식 원문 전수 대조 미완료 상태를 경고로 표시하며, 기존 단가를 임의로 최신 검증값으로 표기하지 않음.

[v10.11.0 추가사항]
- 한전 요금표 PDF 업로드 후 텍스트 추출 및 시행일 인식.
- 기존 계약종별 요금 데이터를 편집 화면에 불러와 기본요금·계절별/시간대별 단가를 직접 검토/수정 가능.
- 변경 단가 비교, 데이터 형식 검증, 브라우저 세션 적용 및 tariff.json 다운로드 지원.
- PDF 표 구조 자동 확정/OCR은 지원하지 않음. PDF 원문 대조 후 사용자 승인 필수.

[v10.12.0 추가사항]
- 개별 전선·케이블 및 차단기 선택 화면에 KEC 기준 허용전류 계산과 보호협조 표시 추가.
- 구리도체 XLPE 90℃ CV/F-CV, 3개 부하도체, 단일회로 기준 참고 허용전류표를 공사방법 A1~G로 추가.
- 기중 주위온도 보정계수 자동 적용, 집합 보정계수 직접 입력, D1/D2 지중온도 보정계수 직접 입력.
- Ib ≤ In ≤ Iz 기본 보호협조 조건 비교 및 케이블 허용전류 기준 차단기 정격 후보 표시.
- HIV/HFIX/KIV, 2/4개 부하도체, 제조사 I₂, 단락전류/차단용량은 자동 확정하지 않고 별도 확인하도록 제한 표시.
- 기준값 출처: KEC 핸드북 부록 230-1 / KS C IEC 60364-5-52 부속서 B 참고 전사 데이터. 정식 표준 원문 대조와 현장 적용 확인 필요.

- 기준표의 숫자는 공개된 참고표를 전사한 일부 데이터로, 정식 KEC/KS 원문 전체를 독립 대조한 인증 데이터가 아님. 설계·시공 전 최신 공식 핸드북/KS 원표 및 현장 조건으로 검증 필요.

[v10.13.0 추가사항]
- 차단기 개별 선정: AT를 선택하면 케이블 종류 CV 기준 추천 SQ와 기준 허용전류가 즉시 표시되도록 단순화.
- 케이블 개별 선정: 차단기 AT 및 CV/F-CV만 선택하면 권장 케이블 굵기와 허용전류가 즉시 표시.
- 전선 허용전류 계산기: 차단기 AT와 케이블 종류만 선택하는 간편 확인 방식으로 변경.
- 보정계수 입력 및 보정 계산 제거. 기본 참고조건은 B2, 구리 XLPE 90℃, 3개 부하도체, 단일회로, 주위온도 30℃.
- 본 기능은 현장 빠른 참고용이며 실제 공사방법·온도·집합·부하도체 조건이 다른 경우 KEC 원표 및 보정 검토 필요.


[v10.14.0 추가사항]
- 개별 자재선정의 전선·케이블 메뉴를 케이블 종류 + SQ 직접 선택 방식으로 변경. 선택 즉시 기준 허용전류 표시.
- 케이블 종류: CV, F-CV, TFR-CV, IV, HIV, HFIX, KIV, VCT, VCTF, CVV 추가.
- CV/F-CV/TFR-CV는 기존 구리 XLPE 90℃ B2 기준표 사용. IV는 구리 PVC 70℃ B2 기준표 사용.
- HIV/HFIX/KIV/VCT/VCTF/CVV는 제품별 구조·온도등급·심수 등에 따라 기준이 달라 자동 허용전류를 임의 표시하지 않고 제조사 자료 확인 안내.
- 차단기 개별 선정은 차단기 정보만 표시하며 케이블 추천은 분리.
- 전기계산기 전선 허용전류 메뉴는 기존 간편 확인 흐름을 유지하고 케이블 종류 선택 목록만 확대.
- 기준표: KS C IEC 60364-5-52 Annex B Table B.52.4 PVC 70℃ 3개 부하도체 B2 참고값 및 기존 XLPE 90℃ 전사 데이터. 정식 최신 KEC/KS 원문 및 현장조건 대조 필수.


[v10.15.0 추가사항]
- 전기계산기에서 전선 허용전류 메뉴 제거. 허용전류 확인은 개별 자재선정의 케이블 종류·굵기 선택 메뉴로 통합.
- 허용전류 기준표가 내장된 케이블만 표시: CV, F-CV, TFR-CV(XLPE 90℃ B2 참조표), IV(PVC 70℃ B2 참조표). HIV, HFIX, KIV, VCT, VCTF, CVV 목록 제거.
- 자재선정 케이블 굵기 선택은 해당 케이블 종류의 내장 기준표에 실제 값이 존재하는 굵기만 표시.
- 전압강하 계산기 추가: 단상/삼상, 전압, 케이블 종류·굵기, 편도 길이, 부하전류, 역률 입력. 도체 저항률을 이용한 간편 추정으로 리액턴스 미반영.
- 모터 보호계전기 설정 참고 추가: 명판전류 기준, 직입/Y-△/인버터 구분, Y-△ 계전기 설치 위치, CT비 반영. 모델별 매뉴얼 검토 안내.
- 전기계산기 탭 이벤트 범위를 data-calc로 한정해 개별 자재선정 탭과 이벤트 충돌 방지.

[v10.16.0 추가사항]
- 모터 과부하 보호계전기 계산기를 직결형 / CT형 선택 방식으로 개선
- 모터 명판 정격전류 기준 설정값 및 CT 1차/2차 환산값 표시
- 직입기동, Y-△ 기동(△ 내부 설치 시 1/√3 환산), 인버터 운전 참고사항 구분
- R/S/T 실측 부하전류 입력 및 평균전류·최대상전류·불평형률 표시
- 명판 정격전류 미입력 시 실측전류만으로 설정값을 확정하지 않도록 안내


[v10.19.0 추가사항]
- 전기계산기에서 모터 보호계전기 및 과부하 설정 계산 기능 제거
- 관련 입력 항목, 계산 로직, 탭 및 안내 문구 제거
- 부하전류·전압강하·3상 전류 불평형률·전력량 계산 기능은 유지


[v10.21.0 전기 자재 목록 추가]
- 전기 자재 목록 메뉴 추가: 사진 카드형 목록 및 자재명 표시.
- 자재 등록/수정/삭제, 분류, 규격/모델, 메모, 이미지 업로드 지원.
- 자재명/규격/메모 검색 및 분류 필터 지원.
- 업로드 이미지는 브라우저에서 축소 후 저장.
- 데이터는 현재 브라우저의 localStorage에 저장되며 다른 기기/브라우저와 자동 동기화되지 않음.


[v10.24.0 전기공사 자재 카탈로그 확장]
- 통일된 흰색 배경의 제품형 이미지 16종을 기본 자재 카드에 제공.
- 전선·케이블, 단자대, 압착기, 테스터기, 찬넬, 클램프, 전선관, 롱로즈, 계장용 드라이버, CT, PT, 푸쉬버튼, 플로트 수위계, 리미트 스위치, MC, MCCB 기본 항목 등록.
- 차단·보호기기, 제어기기, 전선·케이블, 단자·접속자재, 배선·배관자재, 공구·측정기기, 계측·변성기기, 센서·검출기기 등으로 분류 체계 확장.
- 기존 자재 등록/수정/삭제/검색 기능 유지.
- 기본 이미지는 제품 형태를 설명하는 일반 참고 이미지이며 제조사·모델별 실제 외형과 다를 수 있음.


[v10.24.0] Catalog images are embedded directly in script.js as data URLs. This prevents broken image paths when deploying to GitHub Pages or hosting under a subdirectory. Existing catalog entries are automatically migrated from assets/catalog paths to embedded images on first load.


[v10.25.0] Added 16 electrical installation materials and consumables in dedicated categories. Default entries are appended to existing browser catalogs without clearing user-added entries. Images are embedded as data URLs.


[v10.26.0] Catalog narrowed to electrical construction materials and hand tools only: CD conduit, PF flexible conduit, metal conduit, flexible metal conduit, C-channel, channel clamps/joints, junction boxes, high boxes, conduit connectors/couplings/locknuts/bushings/saddles, and common hand tools. On first load, old built-in base entries are replaced by the focused set while user-created entries are retained.


[v10.27.0] Removed all default catalog product photos. Existing standard material names remain but show '사진 미등록' until the user uploads a photo. Added user-defined categories with local persistence and numbered accordion sections; tapping a category opens its item list. Existing user-uploaded photos and custom items are retained. Default catalog image assets are no longer required.


[v10.32.0 메뉴 우선 단일 화면 및 Firebase 자재 카탈로그 동기화]\n- 전기 자재 목록은 Firebase Cloud Firestore에 저장되며 여러 기기에서 실시간 공유됩니다.\n- 자재 사진은 Firebase Storage에 업로드됩니다.\n- 최초 접속 시 기존 브라우저 localStorage의 자재/분류를 Firestore로 1회 이전합니다.\n- Firebase 프로젝트 설정은 script.js의 firebaseConfig에 반영되어 있습니다.\n- Firestore 및 Storage Rules가 공개 읽기/쓰기를 허용해야 하며, URL을 아는 누구나 수정/삭제할 수 있으므로 정기 백업이 필요합니다.\n
[v10.32.0 메뉴 표시 개선]
- 최초 접속 시 기능 메뉴만 표시합니다.
- 메뉴를 선택하면 선택한 기능 화면만 표시합니다.
- 각 기능 상단의 기능 메뉴로 돌아가기 버튼을 누르면 메뉴 화면으로 복귀합니다.
- CSS/JS 버전 및 서비스워커 캐시 버전을 갱신해 이전 버전 캐시로 인한 화면 혼합을 방지합니다.

[v10.44.0 전기설비 사용 가이드 간소화]
- LS 인버터 iG5A, iS7, S100, H100, G100별 키패드/리모트/통신 지령 설정만 간결하게 표시.
- HMI 운전은 PLC 접점·아날로그·RS-485 경로별 설정만 제공.
- EOCR 가이드를 LS ELECTRIC DMPi 디지털형 중심으로 재구성하고 아날로그형 메뉴를 제거.
- 긴 요약·공통 안전문구·하단 고지 및 매뉴얼 링크 제거.


v10.52.2 hotfix: Added the missing qs(selector) DOM helper used by equipment-guide initialization. Updated HTML/CSS asset query versions and service-worker cache name to 10.52.2.


[v10.53.3]
- LS 인버터 주요 사용 가이드 항목에 모델별 순번 적용.
- LS DMPi EOCR 트립/알람 표시를 인버터 고장 카드와 같은 형식(표시·의미·고장 조건·원인·조치)으로 추가.


[v10.53.3]
- EOCR 중복된 '트립 발생 시 점검 및 복귀' 항목 제거, 트립 코드별 원인·조치 안내로 일원화.
- SV-iG5A, iS7, S100, H100, G100 각 모델에 LS ELECTRIC 공식 사용설명서/카탈로그/자료실 링크 추가.


[v10.53.3]
- EOCR 1번(적용 모델 및 형식 확인), 6번(트립 발생 시 점검 및 복귀) 메뉴 제거.
- EOCR 트립 항목명을 '트립 표시 및 조치 방법'으로 변경하고 순번 재정렬.
- DMPi 과전류 보호 설정에 정격전류(5.r-C) 설정 순서 및 모델별 설정범위 추가, 동작특성·동작시간·기동지연 설정 절차 정정.


[v10.53.3]
- EOCR '보호기능 및 옵션 확인' 메뉴 삭제 및 나머지 메뉴 순번 재정렬.

[v10.58.4 EOCR DMPi 표시부 외관 사진]
- EOCR DMPi 상세 가이드 제목 아래에 분리형 표시부 외관 사진 추가.
- 표시부가 중심에 보이도록 사진 영역을 가로형으로 크롭 표시.
- 기존 EOCR 메뉴, 잠금 안내(0번), 데이터 및 계산 기능은 변경하지 않음.
- 사진은 외부 이미지 주소를 사용하므로 인터넷 연결이 필요함.


[v10.58.5 전기계산기 페이지 구성 및 역률 개선 계산 추가]
- 순번형 기능 선택 목록에서 클릭한 계산 페이지만 표시하고, 페이지 하단 닫기 버튼으로 선택 목록 복귀.
- 역률 개선 계산(유효전력, 현재 역률, 목표 역률 기반 필요 콘덴서 kvar) 추가.
- 전류 불평형률 판정 기준: 별지 제8호 30% 이하 적합, 30% 초과 요주의.


[v10.58.6 개별 자재선정 개선]
- 개별 자재선정 기능을 순번형 목록으로 변경하고 선택한 항목만 표시, 닫기로 목록 복귀.
- LS ELECTRIC 표준 정격전류 후보를 활용하도록 부하전류 입력 및 상위 후보 자동 선택 추가.
- 차단기 결과에 LS 제품군, AF/AT, 극수, 단락차단용량 확인 및 Ib≤In≤Iz 검토 주의사항 표시.
- 압착단자·전선관 부속 결과의 자동 표시 및 입력 변경 시 갱신을 적용.
- 정확한 주문 형번과 Icu/Ics는 LS 공식 카탈로그에서 전압·극수·세부 시리즈별 확인하도록 안내.
\n\n[v10.58.7 개별 자재선정 초기화 및 부하전류 선정 개선]\n- 기능 진입 시 순번 목록만 표시하고 어떤 자재 선정 페이지도 자동 선택하지 않음.\n- 기능 페이지를 나갔다가 다시 진입하면 선택 상세, 입력값, 계산 결과를 초기화.\n- 차단기는 부하전류를 기준으로 등록된 LS 표준 정격전류 중 상위 정격을 자동 선택하고 이를 수용하는 최소 등록 프레임을 선택.\n

[v10.58.8 개선]
- 차단기 선정은 부하전류+케이블 종류/굵기 입력으로 KEC 기본 허용전류를 확인하고 LS 표준 정격 후보 중 Ib≤In≤Iz를 만족하는 정격을 제시.
- 케이블 허용전류표 기본조건과 보정계수/단락전류/차단용량 확인 주의사항 표시.
- 자재선정 기능 명칭 구체화 및 목록·상세 제목 통일.
- 전기계산기/자재선정 순번 모바일 글자 확대.
- 기능 메뉴 이모지를 장비 범주형 UI 픽토그램으로 교체.

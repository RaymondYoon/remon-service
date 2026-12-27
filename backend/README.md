# Remon — Backend

AI 단편소설 서비스 **Remon** 의 API 서버 (Java 17, Spring Boot 3.5).
서비스 소개·아키텍처·화면은 [루트 README](../README.md) 에 있다.

## 실행

```powershell
.\run-dev.ps1        # = gradlew bootRun --args='--spring.profiles.active=dev'
```

- dev 프로파일은 Docker·MySQL·Redis·API 키 없이 뜬다 (H2 파일 DB `.localdb/`, AI 키가 없으면 가짜 생성기)
- API: http://localhost:8080 · Swagger: http://localhost:8080/swagger-ui.html
- 관리자 계정(로컬 전용): `admin@remon.com` / `local-admin-1234`
- MySQL 로 운영과 같은 스키마를 확인하려면 루트에서 `docker compose up` ([루트 README](../README.md#로컬-실행))

## 테스트

```bash
./gradlew test       # JUnit (H2, 외부 API 불필요) + JaCoCo 리포트 build/reports/jacoco
```

## 더 보기

- 패키지 구조·API 목록·작업 규칙·트러블슈팅: [`CLAUDE.md`](CLAUDE.md)
- 변경 이력: [`../CHANGELOG.md`](../CHANGELOG.md)
- 스키마 변경은 `src/main/resources/db/migration/` 의 Flyway SQL 로만 한다 (운영은 `ddl-auto=validate`)

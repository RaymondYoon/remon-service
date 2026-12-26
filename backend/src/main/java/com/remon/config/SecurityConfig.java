package com.remon.config;

import com.remon.ratelimit.RateLimitFilter;
import com.remon.security.JwtAuthenticationFilter;
import com.remon.security.JwtTokenProvider;
import com.remon.security.SessionGuard;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtTokenProvider jwtTokenProvider;
    private final RateLimitFilter rateLimitFilter;
    private final List<String> allowedOrigins;
    private final SessionGuard sessionGuard;

    public SecurityConfig(JwtTokenProvider jwtTokenProvider, RateLimitFilter rateLimitFilter,
                          org.springframework.beans.factory.ObjectProvider<SessionGuard> sessionGuard,
                          @Value("${cors.allowed-origins:https://remon-service.vercel.app}") List<String> allowedOrigins) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.rateLimitFilter = rateLimitFilter;
        this.allowedOrigins = allowedOrigins;
        this.sessionGuard = sessionGuard.getIfAvailable();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                // 보안 헤더: HTTPS 고정(프록시 뒤라 요청이 http 로 보여도 항상 붙인다), 리퍼러 숨김,
                // API 응답은 어떤 리소스도 불러오지 못하게 (공유 미리보기 HTML·Swagger 화면은 스크립트가 필요해 제외)
                .headers(headers -> headers
                        .httpStrictTransportSecurity(hsts -> hsts
                                .requestMatcher(request -> true)
                                .maxAgeInSeconds(31536000)
                                .includeSubDomains(true))
                        .referrerPolicy(referrer -> referrer.policy(
                                org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER))
                        .addHeaderWriter(new org.springframework.security.web.header.writers.DelegatingRequestMatcherHeaderWriter(
                                request -> {
                                    String uri = request.getRequestURI();
                                    return !uri.startsWith("/share/") && !uri.startsWith("/swagger-ui") && !uri.startsWith("/v3/api-docs");
                                },
                                new org.springframework.security.web.header.writers.StaticHeadersWriter(
                                        "Content-Security-Policy",
                                        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"))))
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // SSE 등 비동기 응답의 후속(ASYNC) 디스패치 — 최초 요청에서 이미 인가를 마쳤으므로 다시 검사하지 않는다
                        .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ASYNC).permitAll()
                        // 처리되지 않은 예외는 /error 로 포워드된다 — 이 ERROR 디스패치까지 인증을 요구하면
                        // 400·500 이 401 "로그인이 필요합니다" 로 바뀌어 클라이언트가 토큰 재발급·로그아웃을 해 버린다
                        .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll()
                        // 인증 없이 접근 허용
                        .requestMatchers("/api/users/register", "/api/users/login").permitAll()
                        // 카카오 OAuth 진입점 + 콜백
                        .requestMatchers("/api/auth/kakao", "/api/auth/kakao/**").permitAll()
                        // Refresh Token으로 Access Token 재발급 (인증 불필요)
                        .requestMatchers("/api/auth/refresh").permitAll()
                        // OAuth 단기 코드 교환 (인증 불필요)
                        .requestMatchers("/api/auth/code-exchange").permitAll()
                        // 가입용 이메일 인증번호 (인증 불필요)
                        .requestMatchers("/api/auth/email-code", "/api/auth/email-verification").permitAll()
                        .requestMatchers("/api/auth/password-reset", "/api/auth/password-reset/code").permitAll()
                        // 공유 미리보기 (메신저 링크 미리보기 봇용 HTML)
                        .requestMatchers(HttpMethod.GET, "/share/**").permitAll()
                        // Actuator health check
                        .requestMatchers("/actuator/health").permitAll()
                        // 그 외 Actuator(metrics 등)는 관리자 전용
                        .requestMatchers("/actuator/**").hasRole("ADMIN")
                        // Swagger UI
                        .requestMatchers("/swagger-ui/**", "/v3/api-docs/**", "/swagger-ui.html").permitAll()
                        // 내 책 / 피드 / 좋아요한 책은 로그인 필요 — 아래 "/api/books/*" permitAll 보다 먼저 선언해야 함
                        .requestMatchers(HttpMethod.GET, "/api/books/my", "/api/books/feed", "/api/books/liked").authenticated()
                        // 책 직접 등록은 관리자 전용 (일반 사용자는 /api/books/generate 사용)
                        .requestMatchers(HttpMethod.POST, "/api/books").hasRole("ADMIN")
                        // 책 목록/상세 조회 (비로그인 허용)
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/books").permitAll()
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/books/*").permitAll()
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/books/explore").permitAll()
                        // 이어 쓴 다음 편 목록 (비로그인 허용)
                        .requestMatchers(HttpMethod.GET, "/api/books/*/sequels", "/api/books/*/series",
                                "/api/books/*/recommendations").permitAll()
                        // 리뷰 목록 조회 (비로그인 허용)
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/books/*/reviews").permitAll()
                        // 유저 프로필 조회 (비로그인 허용)
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/users/*/profile").permitAll()
                        // 팔로워·팔로잉 목록 조회 (비로그인 허용)
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/follow/*/followers").permitAll()
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/follow/*/following").permitAll()
                        // 전체 유저 목록은 관리자 전용
                        .requestMatchers(HttpMethod.GET, "/api/users").hasRole("ADMIN")
                        // 어드민 전용 API
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        // 그 외 모든 요청은 JWT 인증 필요
                        .anyRequest().authenticated()
                )
                // 인증 없음/만료 토큰 → 401 (기본값 403이면 클라이언트의 401 토큰 재발급 로직이 동작하지 않음)
                // 권한 부족(로그인했지만 ADMIN 아님)은 기본 AccessDeniedHandler 로 403 유지
                .exceptionHandling(ex -> ex.authenticationEntryPoint((request, response, authException) -> {
                    response.setStatus(HttpStatus.UNAUTHORIZED.value());
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.setCharacterEncoding("UTF-8");
                    response.getWriter().write("{\"error\":\"로그인이 필요합니다.\"}");
                }))
                .addFilterBefore(rateLimitFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(new JwtAuthenticationFilter(jwtTokenProvider, sessionGuard),
                        UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        // 허용 출처는 cors.allowed-origins (기본: 운영 웹). dev 프로파일은 localhost 를 추가로 허용
        config.setAllowedOrigins(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public BCryptPasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}

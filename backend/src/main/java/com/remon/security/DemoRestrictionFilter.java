package com.remon.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * 체험 계정(DEMO)은 여러 사람이 함께 쓰는 계정이라 둘러보기만 할 수 있다.
 * 조회(GET)와 내 서재(읽기 시작·쪽 저장)·알림 읽음·로그아웃만 허용하고,
 * 그 밖의 바꾸는 요청(책 만들기·리뷰·좋아요·팔로우·신고·계정 변경 등)은 403 DEMO_RESTRICTED 로 거절한다.
 * 새 API 를 만들어도 따로 손대지 않으면 체험 계정에서는 막힌다.
 */
public class DemoRestrictionFilter extends OncePerRequestFilter {

    public static final String DEMO_AUTHORITY = "ROLE_DEMO";
    static final String MESSAGE = "체험 계정에서는 쓸 수 없는 기능이에요. 가입하면 바로 쓸 수 있어요.";

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (isDemo(SecurityContextHolder.getContext().getAuthentication()) && !isAllowed(request)) {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding("UTF-8");
            response.getWriter().write("{\"error\":\"" + MESSAGE + "\",\"code\":\"DEMO_RESTRICTED\"}");
            return;
        }
        chain.doFilter(request, response);
    }

    public static boolean isDemo(Authentication authentication) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(authority -> DEMO_AUTHORITY.equals(authority.getAuthority()));
    }

    private static boolean isAllowed(HttpServletRequest request) {
        String method = request.getMethod();
        if ("GET".equals(method) || "HEAD".equals(method) || "OPTIONS".equals(method)) return true;
        String path = request.getRequestURI();
        return path.equals("/api/library") || path.startsWith("/api/library/")
                || path.startsWith("/api/notifications/")
                || path.equals("/api/users/logout")
                || path.equals("/api/auth/demo");
    }
}

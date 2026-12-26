package com.remon.book.controller;

import com.remon.book.dto.CoverStatusResponse;
import com.remon.book.service.CoverRegenerationService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/** 작가의 표지 다시 만들기 (레몬 1개) */
@RestController
@RequestMapping("/api/books/{id}/cover")
public class BookCoverController {

    private final CoverRegenerationService coverRegenerationService;

    public BookCoverController(CoverRegenerationService coverRegenerationService) {
        this.coverRegenerationService = coverRegenerationService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    public CoverStatusResponse regenerate(@PathVariable Long id, Authentication authentication) {
        coverRegenerationService.request(authentication.getName(), id);
        return new CoverStatusResponse(CoverRegenerationService.RUNNING, null);
    }

    @GetMapping("/status")
    public CoverStatusResponse status(@PathVariable Long id, Authentication authentication) {
        return coverRegenerationService.status(authentication.getName(), id);
    }
}

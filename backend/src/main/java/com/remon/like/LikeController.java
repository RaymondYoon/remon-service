package com.remon.like;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/books/{bookId}/like")
public class LikeController {

    private final LikeService likeService;

    public LikeController(LikeService likeService) {
        this.likeService = likeService;
    }

    @PostMapping
    public LikeResponse like(@PathVariable Long bookId, Authentication authentication) {
        return likeService.like(authentication.getName(), bookId);
    }

    @DeleteMapping
    public LikeResponse unlike(@PathVariable Long bookId, Authentication authentication) {
        return likeService.unlike(authentication.getName(), bookId);
    }
}

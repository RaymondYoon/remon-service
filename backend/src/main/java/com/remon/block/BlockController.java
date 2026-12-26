package com.remon.block;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/blocks")
public class BlockController {

    private final BlockService blockService;

    public BlockController(BlockService blockService) {
        this.blockService = blockService;
    }

    /** 내가 숨긴 작가 목록 */
    @GetMapping
    public List<BlockedUserResponse> getBlockedUsers(Authentication authentication) {
        return blockService.getBlockedUsers(authentication.getName());
    }

    @PostMapping("/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void block(@PathVariable Long userId, Authentication authentication) {
        blockService.block(authentication.getName(), userId);
    }

    @DeleteMapping("/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unblock(@PathVariable Long userId, Authentication authentication) {
        blockService.unblock(authentication.getName(), userId);
    }
}

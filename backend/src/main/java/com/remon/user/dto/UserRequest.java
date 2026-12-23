package com.remon.user.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class UserRequest {

    @NotBlank
    @Email
    private String email;

    @NotBlank
    @Size(min = 8, max = 72, message = "비밀번호는 8자 이상 72자 이하여야 합니다.")
    private String password;

    /** 이메일 인증번호 6자리 — 메일 발송 설정이 있을 때만 필수 */
    @Size(max = 10)
    private String emailCode;

    // provider / providerId 는 받지 않는다 — 이메일 가입은 항상 local (카카오 계정 사칭 방지)

    @NotBlank
    @Size(max = 20, message = "닉네임은 20자 이하여야 합니다.")
    private String nickname;
}

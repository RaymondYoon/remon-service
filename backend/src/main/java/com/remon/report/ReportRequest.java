package com.remon.report;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ReportRequest(
        @NotNull(message = "신고 대상을 골라 주세요.") ReportTargetType targetType,
        @NotNull(message = "신고 대상을 골라 주세요.") Long targetId,
        @NotNull(message = "신고 사유를 골라 주세요.") ReportReason reason,
        @Size(max = 500, message = "설명은 500자까지 쓸 수 있어요.") String detail) {
}

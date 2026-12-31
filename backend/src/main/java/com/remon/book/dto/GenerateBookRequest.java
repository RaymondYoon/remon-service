package com.remon.book.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@NoArgsConstructor
public class GenerateBookRequest {

    // 길이 제한: 프롬프트에 그대로 들어가므로 비용·메모리 남용과 지시 끼워 넣기를 막는다 (웹·앱 입력 한도와 같음)
    @NotEmpty
    @Size(max = 4, message = "키워드는 최대 4개입니다.")
    private List<@NotBlank @Size(max = 20, message = "키워드는 20자 이하여야 합니다.") String> keywords;  // 예: ["우주", "고양이"]  최대 4개

    @NotBlank
    @Size(max = 10)
    private String genre;           // "SF" | "판타지" | "로맨스" | "일상" | "공포"

    @NotEmpty
    @Size(max = 2, message = "분위기는 최대 2개입니다.")
    private List<@Size(max = 20) String> tone;      // ["WARM", "DARK"] 최대 2개

    @Size(max = 10)
    private String ending;               // "HAPPY" | "SAD" | "OPEN" (선택, 기본값 HAPPY)

    @Size(max = 3, message = "주인공은 최대 3명입니다.")
    private List<@Size(max = 20) String> protagonistNames; // 주인공 이름 (여러 명 가능, 선택)

    @Size(max = 3, message = "주인공 성격은 최대 3개입니다.")
    private List<@Size(max = 20) String> protagonistTrait; // 주인공 성격 특징 (선택, 최대 3개)

    @Size(max = 10)
    private String viewpoint;             // 서술 시점 ("1인칭" | "3인칭", 기본값 "3인칭")

    @Size(max = 200, message = "시놉시스는 200자 이하여야 합니다.")
    private String synopsis;              // 한 줄 시놉시스 (선택)

    @Size(max = 4, message = "조연은 최대 4명입니다.")
    private List<@Size(max = 20) String> characters;      // 조연 이름 목록 (선택)

    @Size(max = 10)
    private String style;                 // 문체 "PLAIN"(담백한 소설, 기본) | "LIVELY"(톡톡 튀는 이야기) — 이어 쓰기는 앞 편을 따른다

    private Long parentBookId;            // 이어 쓰기: 이 책의 다음 편으로 만든다 (선택)
}

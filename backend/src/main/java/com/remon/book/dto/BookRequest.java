package com.remon.book.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Getter
@NoArgsConstructor
public class BookRequest {

    @NotBlank
    private String title;

    @NotBlank
    private String author;

    private String isbn;
    private LocalDate publishedDate;   // 비우면 오늘 (서비스 시간대), 형식이 틀리면 400
    private double price;
    private String description;
}

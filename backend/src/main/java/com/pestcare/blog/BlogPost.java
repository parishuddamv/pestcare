package com.pestcare.blog;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "blog_posts")
@Getter
@Setter
public class BlogPost {

    public enum Category { COCKROACH, MOSQUITO, TERMITE, RODENT, GENERAL, MONSOON }

    public enum Status { DRAFT, PUBLISHED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String slug;
    private String title;
    private String excerpt;
    /** Simple markdown: ## headings, - bullets, **bold**, blank lines between paragraphs. */
    private String content;

    @Enumerated(EnumType.STRING)
    private Category category;

    private String coverImageUrl;
    private int readMinutes;

    @Enumerated(EnumType.STRING)
    private Status status = Status.DRAFT;

    private LocalDateTime publishedAt;
    private Long authorId;
    private LocalDateTime createdAt = LocalDateTime.now();
    private LocalDateTime updatedAt = LocalDateTime.now();
}

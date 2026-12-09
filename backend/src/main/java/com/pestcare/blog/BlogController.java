package com.pestcare.blog;

import com.pestcare.common.ApiException;
import com.pestcare.config.AuthUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

@RestController
public class BlogController {

    private final BlogPostRepository posts;

    public BlogController(BlogPostRepository posts) {
        this.posts = posts;
    }

    public record PostSummary(Long id, String slug, String title, String excerpt, BlogPost.Category category,
                              String coverImageUrl, int readMinutes, LocalDateTime publishedAt) {
        static PostSummary of(BlogPost p) {
            return new PostSummary(p.getId(), p.getSlug(), p.getTitle(), p.getExcerpt(), p.getCategory(), p.getCoverImageUrl(),
                    p.getReadMinutes(), p.getPublishedAt());
        }
    }

    // ---------------------------------------------------------------- public

    @GetMapping("/api/blog")
    public List<PostSummary> list(@RequestParam(required = false) BlogPost.Category category,
                                  @RequestParam(defaultValue = "newest") String sort) {
        Comparator<BlogPost> order = Comparator.comparing(BlogPost::getPublishedAt, Comparator.nullsLast(Comparator.<LocalDateTime>naturalOrder()));
        return posts.findByStatusOrderByPublishedAtDesc(BlogPost.Status.PUBLISHED).stream()
                .filter(p -> category == null || p.getCategory() == category)
                .sorted(sort.equals("oldest") ? order : order.reversed())
                .map(PostSummary::of).toList();
    }

    @GetMapping("/api/blog/{slug}")
    public BlogPost get(@PathVariable String slug) {
        return posts.findBySlug(slug).filter(p -> p.getStatus() == BlogPost.Status.PUBLISHED)
                .orElseThrow(() -> ApiException.notFound("Article"));
    }

    // ---------------------------------------------------------------- admin

    public record PostRequest(@NotBlank @Size(max = 200) String title,
                              @Pattern(regexp = "^$|^[a-z0-9]+(-[a-z0-9]+)*$", message = "use lowercase letters, numbers and hyphens") @Size(max = 120) String slug,
                              @Size(max = 400) String excerpt,
                              @NotBlank @Size(max = 20000) String content,
                              @NotNull BlogPost.Category category,
                              @Size(max = 300) String coverImageUrl,
                              @NotNull BlogPost.Status status) {}

    @GetMapping("/api/admin/blog")
    public List<BlogPost> adminList() {
        return posts.findAllByOrderByUpdatedAtDesc();
    }

    @PostMapping("/api/admin/blog")
    @Transactional
    public BlogPost create(@Valid @RequestBody PostRequest r) {
        BlogPost p = new BlogPost();
        p.setAuthorId(AuthUser.current().id());
        apply(p, r);
        if (posts.existsBySlug(p.getSlug())) throw ApiException.conflict("Another article already uses this URL");
        return posts.save(p);
    }

    @PutMapping("/api/admin/blog/{id}")
    @Transactional
    public BlogPost update(@PathVariable Long id, @Valid @RequestBody PostRequest r) {
        BlogPost p = posts.findById(id).orElseThrow(() -> ApiException.notFound("Article"));
        apply(p, r);
        if (posts.existsBySlugAndIdNot(p.getSlug(), id)) throw ApiException.conflict("Another article already uses this URL");
        return p;
    }

    @DeleteMapping("/api/admin/blog/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable Long id) {
        posts.delete(posts.findById(id).orElseThrow(() -> ApiException.notFound("Article")));
        return Map.of("deleted", true);
    }

    private void apply(BlogPost p, PostRequest r) {
        p.setTitle(r.title().trim());
        p.setSlug(r.slug() == null || r.slug().isBlank() ? slugify(r.title()) : r.slug().trim());
        p.setExcerpt(r.excerpt() == null || r.excerpt().isBlank() ? null : r.excerpt().trim());
        p.setContent(r.content());
        p.setCategory(r.category());
        p.setCoverImageUrl(r.coverImageUrl() == null || r.coverImageUrl().isBlank() ? null : r.coverImageUrl().trim());
        p.setReadMinutes(Math.max(1, (int) Math.round(r.content().split("\\s+").length / 200.0)));
        if (r.status() == BlogPost.Status.PUBLISHED && p.getPublishedAt() == null) p.setPublishedAt(LocalDateTime.now());
        p.setStatus(r.status());
        p.setUpdatedAt(LocalDateTime.now());
    }

    static String slugify(String title) {
        String s = title.toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
        if (s.isEmpty()) s = "article";
        return s.length() > 120 ? s.substring(0, 120).replaceAll("-$", "") : s;
    }
}

package com.pestcare.blog;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BlogPostRepository extends JpaRepository<BlogPost, Long> {

    Optional<BlogPost> findBySlug(String slug);

    boolean existsBySlug(String slug);

    boolean existsBySlugAndIdNot(String slug, Long id);

    List<BlogPost> findByStatusOrderByPublishedAtDesc(BlogPost.Status status);

    List<BlogPost> findAllByOrderByUpdatedAtDesc();
}

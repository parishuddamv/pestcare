package com.pestcare.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByPhone(String phone);

    boolean existsByRole(Role role);

    List<User> findByRoleOrderByNameAsc(Role role);

    List<User> findByBusinessAccountIdOrderByNameAsc(Long businessAccountId);

    /** Pass q = "" to list everyone with the role. */
    @Query("""
            select u from User u where u.role = :role and (
              lower(u.name) like lower(concat('%', :q, '%'))
              or u.phone like concat('%', :q, '%')
              or lower(coalesce(u.businessName, '')) like lower(concat('%', :q, '%')))
            order by u.createdAt desc""")
    List<User> search(@Param("role") Role role, @Param("q") String q);
}

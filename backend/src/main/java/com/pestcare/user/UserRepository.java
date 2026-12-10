package com.pestcare.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    /** Current role and status, checked on every request so role changes and deactivation apply at once. */
    interface AccessView {
        Role getRole();
        boolean isActive();
        String getName();
    }

    @Query("select u.role as role, u.active as active, u.name as name from User u where u.id = :id")
    Optional<AccessView> findAccess(@Param("id") Long id);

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

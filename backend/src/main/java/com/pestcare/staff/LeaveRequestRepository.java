package com.pestcare.staff;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface LeaveRequestRepository extends JpaRepository<LeaveRequest, Long> {

    List<LeaveRequest> findByUserIdOrderByFromDateDesc(Long userId);

    List<LeaveRequest> findTop200ByOrderByCreatedAtDesc();

    List<LeaveRequest> findByStatusOrderByCreatedAtAsc(LeaveRequest.Status status);

    long countByStatus(LeaveRequest.Status status);

    /** Leaves with the given status that overlap [from, to]. */
    @Query("select l from LeaveRequest l where l.status = :status and l.fromDate <= :to and l.toDate >= :from")
    List<LeaveRequest> overlapping(@Param("status") LeaveRequest.Status status,
                                   @Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
            select l from LeaveRequest l where l.user.id = :userId and l.status in :statuses
              and l.fromDate <= :to and l.toDate >= :from""")
    List<LeaveRequest> overlappingForUser(@Param("userId") Long userId,
                                          @Param("statuses") List<LeaveRequest.Status> statuses,
                                          @Param("from") LocalDate from, @Param("to") LocalDate to);
}

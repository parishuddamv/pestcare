package com.pestcare.booking;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    List<Booking> findByCustomerIdOrderByScheduledDateDescIdDesc(Long customerId);

    List<Booking> findByTechnicianIdAndScheduledDateOrderByTimeSlotAsc(Long technicianId, LocalDate date);

    List<Booking> findByContractIdOrderByVisitNoAsc(Long contractId);

    List<Booking> findByScheduledDateAndStatusIn(LocalDate date, Collection<BookingStatus> statuses);

    long countByScheduledDateAndStatusIn(LocalDate date, Collection<BookingStatus> statuses);

    long countByStatusInAndScheduledDateGreaterThanEqual(Collection<BookingStatus> statuses, LocalDate from);

    long countByTechnicianIdAndScheduledDateAndStatusIn(Long technicianId, LocalDate date,
                                                       Collection<BookingStatus> statuses);

    long countByStatusAndPaymentStatus(BookingStatus status, PaymentStatus paymentStatus);

    /** Ratings of 4+ with written feedback, newest first, for the public website. */
    @Query("""
            select b from Booking b
            where b.rating >= 4 and b.feedback is not null and length(trim(b.feedback)) > 0
              and (:serviceId is null or b.service.id = :serviceId)
            order by b.completedAt desc, b.id desc""")
    List<Booking> publicReviews(@Param("serviceId") Long serviceId, Pageable page);

    @Query("select avg(b.rating) from Booking b where b.rating is not null")
    Double averageRating();

    long countByRatingIsNotNull();

    List<Booking> findByTechnicianIdAndCompletedAtBetween(Long technicianId, java.time.LocalDateTime from, java.time.LocalDateTime to);

    List<Booking> findByAddress_BusinessAccountIdOrderByScheduledDateDescIdDesc(Long businessAccountId);

    List<Booking> findByCompletedAtBetween(java.time.LocalDateTime from, java.time.LocalDateTime to);

    @Query("select count(distinct b.customer.id) from Booking b where b.status = :status")
    long countCustomersWithStatus(@Param("status") BookingStatus status);

    @Query("""
            select b from Booking b
            where b.scheduledDate between :from and :to
              and (:status is null or b.status = :status)
              and (:technicianId is null or b.technician.id = :technicianId)
            order by b.scheduledDate asc, b.timeSlot asc, b.id asc""")
    List<Booking> adminSearch(@Param("from") LocalDate from, @Param("to") LocalDate to,
                              @Param("status") BookingStatus status, @Param("technicianId") Long technicianId);
}

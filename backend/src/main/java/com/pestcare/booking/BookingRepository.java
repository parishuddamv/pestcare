package com.pestcare.booking;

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

    @Query("""
            select b from Booking b
            where b.scheduledDate between :from and :to
              and (:status is null or b.status = :status)
              and (:technicianId is null or b.technician.id = :technicianId)
            order by b.scheduledDate asc, b.timeSlot asc, b.id asc""")
    List<Booking> adminSearch(@Param("from") LocalDate from, @Param("to") LocalDate to,
                              @Param("status") BookingStatus status, @Param("technicianId") Long technicianId);
}

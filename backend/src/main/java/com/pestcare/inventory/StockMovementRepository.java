package com.pestcare.inventory;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {

    List<StockMovement> findTop300ByOrderByCreatedAtDesc();

    List<StockMovement> findTop300ByItemIdOrderByCreatedAtDesc(Long itemId);

    List<StockMovement> findByBookingId(Long bookingId);

    /** Rows of [itemId, type, sum(quantity)] for one technician. */
    @Query("select m.item.id, m.type, sum(m.quantity) from StockMovement m where m.technicianId = :t group by m.item.id, m.type")
    List<Object[]> technicianTotals(@Param("t") Long technicianId);

    /** Rows of [technicianId, itemId, type, sum(quantity)] for all technicians. */
    @Query("""
            select m.technicianId, m.item.id, m.type, sum(m.quantity) from StockMovement m
            where m.technicianId is not null group by m.technicianId, m.item.id, m.type""")
    List<Object[]> allTechnicianTotals();

    List<StockMovement> findByTypeAndCreatedAtBetween(StockMovement.Type type, LocalDateTime from, LocalDateTime to);
}

package com.pestcare.invoice;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {

    Optional<Invoice> findByBookingId(Long bookingId);

    Optional<Invoice> findByContractId(Long contractId);

    List<Invoice> findByCustomerIdOrderByInvoiceDateDesc(Long customerId);

    List<Invoice> findByInvoiceDateBetweenOrderByInvoiceDateAscSequenceNoAsc(LocalDate from, LocalDate to);

    @Query("select coalesce(max(i.sequenceNo), 0) from Invoice i where i.financialYear = :fy")
    int maxSequence(@Param("fy") String fy);

    @Query("select coalesce(sum(i.totalAmount), 0) from Invoice i where i.invoiceDate between :from and :to")
    BigDecimal sumTotal(@Param("from") LocalDate from, @Param("to") LocalDate to);
}

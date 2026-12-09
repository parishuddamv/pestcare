package com.pestcare.invoice;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** A GST tax invoice. Amounts are frozen at the time of issue; the PDF is rendered from this row. */
@Entity
@Table(name = "invoices")
@Getter
@Setter
public class Invoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String invoiceNo;
    private String financialYear;
    private int sequenceNo;

    @Column(name = "booking_id")
    private Long bookingId;

    @Column(name = "contract_id")
    private Long contractId;

    @Column(name = "customer_id")
    private Long customerId;

    private String customerName;
    private String customerGstin;
    private String billingAddress;
    private String placeOfSupply;
    private String description;
    private BigDecimal taxableAmount;
    private BigDecimal cgst;
    private BigDecimal sgst;
    private BigDecimal igst;
    private BigDecimal totalAmount;
    private LocalDate invoiceDate;
    private LocalDateTime createdAt = LocalDateTime.now();
}

package com.pestcare.finance;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "expenses")
@Getter
@Setter
public class Expense {

    public enum Category { SALARY, CHEMICALS, EQUIPMENT, FUEL, VEHICLE, RENT, UTILITIES, MARKETING, OTHER }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "expense_date")
    private LocalDate date;

    @Enumerated(EnumType.STRING)
    private Category category;

    /** Amount before GST. */
    private BigDecimal amount;
    /** Input GST paid (claimable). */
    private BigDecimal gstAmount = BigDecimal.ZERO;

    private String vendor;
    private String description;
    private String paymentMode;
    private Long technicianId;
    /** Set for rows created by the system, e.g. "PAYOUT:12" or "PURCHASE:34". These are not deleted by hand. */
    private String sourceRef;
    private Long createdBy;
    private LocalDateTime createdAt = LocalDateTime.now();
}

package com.pestcare.staff;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** A salary payment recorded for one staff member for one month. */
@Entity
@Table(name = "payouts")
@Getter
@Setter
public class Payout {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "pay_month")
    private String month;

    private BigDecimal baseSalary;
    private BigDecimal incentive;
    private BigDecimal deduction;
    private BigDecimal adjustment;
    private BigDecimal netAmount;
    private int jobsCompleted;
    private String paymentMode;
    private String note;
    private Long expenseId;
    private LocalDateTime paidAt = LocalDateTime.now();
}

package com.pestcare.payment;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "payments")
@Getter
@Setter
public class Payment {

    public enum Provider { RAZORPAY, MOCK, CASH, UPI_DIRECT, BANK_TRANSFER }

    public enum Status { CREATED, PAID, FAILED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "booking_id")
    private Long bookingId;

    @Column(name = "contract_id")
    private Long contractId;

    @Enumerated(EnumType.STRING)
    private Provider provider;

    private String providerOrderId;
    private String providerPaymentId;
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    private Status status = Status.CREATED;

    private LocalDateTime createdAt = LocalDateTime.now();
    private LocalDateTime paidAt;
}

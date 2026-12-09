package com.pestcare.amc;

import com.pestcare.booking.PaymentStatus;
import com.pestcare.catalog.PropertyType;
import com.pestcare.catalog.ServiceItem;
import com.pestcare.user.Address;
import com.pestcare.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** Annual Maintenance Contract: one payment covering a year of scheduled visits. */
@Entity
@Table(name = "amc_contracts")
@Getter
@Setter
public class AmcContract {

    public enum Status { QUOTED, ACTIVE, EXPIRED, CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String contractNo;

    @ManyToOne(optional = false)
    @JoinColumn(name = "customer_id")
    private User customer;

    @ManyToOne(optional = false)
    @JoinColumn(name = "address_id")
    private Address address;

    @ManyToOne(optional = false)
    @JoinColumn(name = "service_id")
    private ServiceItem service;

    private String businessName;
    private String gstin;

    @Enumerated(EnumType.STRING)
    private PropertyType propertyType;

    private Integer bhk;
    private Integer areaSqft;

    @Enumerated(EnumType.STRING)
    private VisitFrequency frequency;

    private LocalDate startDate;
    private LocalDate endDate;
    private BigDecimal contractValue;
    private BigDecimal gstAmount;
    private BigDecimal totalAmount;

    @Enumerated(EnumType.STRING)
    private Status status = Status.QUOTED;

    @Enumerated(EnumType.STRING)
    private PaymentStatus paymentStatus = PaymentStatus.PENDING;

    private String notes;
    private boolean renewalReminded;
    private LocalDateTime createdAt = LocalDateTime.now();
}

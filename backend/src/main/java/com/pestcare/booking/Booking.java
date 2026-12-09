package com.pestcare.booking;

import com.pestcare.amc.AmcContract;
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

@Entity
@Table(name = "bookings")
@Getter
@Setter
public class Booking {

    public enum PaymentMode { ONLINE, CASH, UPI_DIRECT, BANK_TRANSFER, CONTRACT }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String bookingNo;

    @ManyToOne(optional = false)
    @JoinColumn(name = "customer_id")
    private User customer;

    @ManyToOne(optional = false)
    @JoinColumn(name = "service_id")
    private ServiceItem service;

    @ManyToOne(optional = false)
    @JoinColumn(name = "address_id")
    private Address address;

    @ManyToOne
    @JoinColumn(name = "technician_id")
    private User technician;

    /** Set when this booking is one of the scheduled visits of an AMC. */
    @ManyToOne
    @JoinColumn(name = "contract_id")
    private AmcContract contract;

    private Integer visitNo;

    @Enumerated(EnumType.STRING)
    private PropertyType propertyType;

    private Integer bhk;
    private Integer areaSqft;
    private LocalDate scheduledDate;
    private String timeSlot;

    @Enumerated(EnumType.STRING)
    private BookingStatus status;

    @Enumerated(EnumType.STRING)
    private PaymentStatus paymentStatus = PaymentStatus.PENDING;

    @Enumerated(EnumType.STRING)
    private PaymentMode paymentMode;

    private BigDecimal subtotal;
    private BigDecimal gstAmount;
    private BigDecimal totalAmount;

    private String customerNotes;
    private String chemicalsUsed;
    private String technicianRemarks;
    private String signatureKey;
    private Integer rating;
    private String feedback;
    /** Technician tapped "On my way". */
    private LocalDateTime onTheWayAt;
    private LocalDateTime startedAt;
    private LocalDateTime completedAt;
    private LocalDateTime createdAt = LocalDateTime.now();
}

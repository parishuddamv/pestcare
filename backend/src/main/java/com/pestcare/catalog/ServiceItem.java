package com.pestcare.catalog;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "service_items")
@Getter
@Setter
public class ServiceItem {

    public enum Category { RESIDENTIAL, COMMERCIAL, BOTH }

    /** FLAT = base price; PER_BHK = base for 1 BHK + unit per extra BHK; PER_SQFT = unit x area, minimum base. */
    public enum PricingUnit { FLAT, PER_BHK, PER_SQFT }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String code;
    private String name;
    private String description;
    private String pestType;

    @Enumerated(EnumType.STRING)
    private Category category;

    @Enumerated(EnumType.STRING)
    private PricingUnit pricingUnit;

    private BigDecimal basePrice;
    private BigDecimal unitPrice = BigDecimal.ZERO;
    private BigDecimal gstRate = new BigDecimal("18");
    private int durationMinutes = 60;
    private int warrantyDays;
    private String chemicals;
    private boolean active = true;
}

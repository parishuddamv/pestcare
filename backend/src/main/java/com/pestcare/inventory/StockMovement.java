package com.pestcare.inventory;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * PURCHASE adds to the store. ISSUE moves stock from the store to a technician. RETURN moves it back.
 * USAGE is what a technician used on a job (from what they were issued). ADJUST corrects the store count (+/-).
 */
@Entity
@Table(name = "stock_movements")
@Getter
@Setter
public class StockMovement {

    public enum Type { PURCHASE, ISSUE, RETURN, USAGE, ADJUST }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "item_id")
    private InventoryItem item;

    @Enumerated(EnumType.STRING)
    @Column(name = "movement_type")
    private Type type;

    private BigDecimal quantity;
    private Long technicianId;
    private Long bookingId;
    private BigDecimal unitCost;
    private String note;
    private Long createdBy;
    private LocalDateTime createdAt = LocalDateTime.now();
}

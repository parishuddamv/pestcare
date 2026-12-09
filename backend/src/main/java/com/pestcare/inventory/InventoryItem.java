package com.pestcare.inventory;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "inventory_items")
@Getter
@Setter
public class InventoryItem {

    public enum Category { CHEMICAL, BAIT, EQUIPMENT, PPE, OTHER }

    public enum Unit { ML, L, G, KG, PCS }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;

    @Enumerated(EnumType.STRING)
    private Category category;

    @Enumerated(EnumType.STRING)
    private Unit unit;

    /** Quantity in the store (not counting what technicians are carrying). */
    private BigDecimal stockQty = BigDecimal.ZERO;
    private BigDecimal reorderLevel = BigDecimal.ZERO;
    private BigDecimal costPerUnit = BigDecimal.ZERO;
    private boolean active = true;

    public boolean isLow() {
        return active && stockQty.compareTo(reorderLevel) <= 0;
    }
}

package com.pestcare.inventory;

import com.pestcare.common.ApiException;
import com.pestcare.config.AuthUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/admin/inventory")
public class InventoryController {

    private final InventoryItemRepository items;
    private final StockMovementRepository movements;
    private final InventoryService service;

    public InventoryController(InventoryItemRepository items, StockMovementRepository movements, InventoryService service) {
        this.items = items;
        this.movements = movements;
        this.service = service;
    }

    public record ItemRequest(@NotBlank @Size(max = 120) String name,
                              @NotNull InventoryItem.Category category,
                              @NotNull InventoryItem.Unit unit,
                              @PositiveOrZero BigDecimal reorderLevel,
                              @PositiveOrZero BigDecimal costPerUnit,
                              Boolean active) {}

    @GetMapping("/items")
    public List<InventoryItem> list() {
        return items.findAllByOrderByNameAsc();
    }

    @PostMapping("/items")
    @Transactional
    public InventoryItem create(@Valid @RequestBody ItemRequest r) {
        return items.save(apply(new InventoryItem(), r));
    }

    @PutMapping("/items/{id}")
    @Transactional
    public InventoryItem update(@PathVariable Long id, @Valid @RequestBody ItemRequest r) {
        return apply(items.findById(id).orElseThrow(() -> ApiException.notFound("Item")), r);
    }

    private InventoryItem apply(InventoryItem i, ItemRequest r) {
        i.setName(r.name().trim());
        i.setCategory(r.category());
        i.setUnit(r.unit());
        i.setReorderLevel(r.reorderLevel() == null ? BigDecimal.ZERO : r.reorderLevel());
        i.setCostPerUnit(r.costPerUnit() == null ? BigDecimal.ZERO : r.costPerUnit());
        if (r.active() != null) i.setActive(r.active());
        return i;
    }

    public record MovementDto(Long id, Long itemId, String itemName, InventoryItem.Unit unit, StockMovement.Type type,
                              BigDecimal quantity, Long technicianId, Long bookingId, BigDecimal unitCost, String note,
                              LocalDateTime createdAt) {
        static MovementDto of(StockMovement m) {
            return new MovementDto(m.getId(), m.getItem().getId(), m.getItem().getName(), m.getItem().getUnit(), m.getType(),
                    m.getQuantity(), m.getTechnicianId(), m.getBookingId(), m.getUnitCost(), m.getNote(), m.getCreatedAt());
        }
    }

    @GetMapping("/movements")
    @Transactional(readOnly = true)
    public List<MovementDto> movements(@RequestParam(required = false) Long itemId) {
        return (itemId == null ? movements.findTop300ByOrderByCreatedAtDesc() : movements.findTop300ByItemIdOrderByCreatedAtDesc(itemId))
                .stream().map(MovementDto::of).toList();
    }

    @PostMapping("/movements")
    @Transactional
    public MovementDto record(@RequestBody InventoryService.MovementRequest r) {
        return MovementDto.of(service.record(r, AuthUser.current().id()));
    }

    @GetMapping("/technician-stock")
    public List<InventoryService.TechnicianStock> technicianStock() {
        return service.allTechnicianStock();
    }

    @GetMapping("/low-stock")
    public List<InventoryItem> lowStock() {
        return service.lowStock();
    }
}

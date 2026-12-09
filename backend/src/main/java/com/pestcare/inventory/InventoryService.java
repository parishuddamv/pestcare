package com.pestcare.inventory;

import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.finance.Expense;
import com.pestcare.finance.ExpenseRepository;
import com.pestcare.user.Role;
import com.pestcare.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

@Service
public class InventoryService {

    private final InventoryItemRepository items;
    private final StockMovementRepository movements;
    private final ExpenseRepository expenses;
    private final UserRepository users;

    public InventoryService(InventoryItemRepository items, StockMovementRepository movements,
                            ExpenseRepository expenses, UserRepository users) {
        this.items = items;
        this.movements = movements;
        this.expenses = expenses;
        this.users = users;
    }

    public record MovementRequest(Long itemId, StockMovement.Type type, BigDecimal quantity, Long technicianId,
                                  BigDecimal unitCost, BigDecimal gstAmount, String vendor, String note) {}

    /** Office stock movements: PURCHASE, ISSUE, RETURN, ADJUST. USAGE is recorded by technicians on job completion. */
    @Transactional
    public StockMovement record(MovementRequest r, Long createdBy) {
        if (r.itemId() == null || r.type() == null || r.quantity() == null) throw ApiException.badRequest("Item, type and quantity are required");
        if (r.type() == StockMovement.Type.USAGE) throw ApiException.badRequest("Usage is recorded by technicians when completing a job");
        InventoryItem item = items.findById(r.itemId()).orElseThrow(() -> ApiException.notFound("Item"));
        BigDecimal qty = r.quantity().setScale(2, RoundingMode.HALF_UP);
        if (r.type() != StockMovement.Type.ADJUST && qty.signum() <= 0) throw ApiException.badRequest("Quantity must be more than zero");
        if (r.type() == StockMovement.Type.ADJUST && qty.signum() == 0) throw ApiException.badRequest("Adjustment cannot be zero");

        StockMovement m = new StockMovement();
        m.setItem(item);
        m.setType(r.type());
        m.setQuantity(qty);
        m.setNote(r.note());
        m.setCreatedBy(createdBy);

        switch (r.type()) {
            case PURCHASE -> {
                item.setStockQty(item.getStockQty().add(qty));
                if (r.unitCost() != null && r.unitCost().signum() > 0) {
                    m.setUnitCost(r.unitCost());
                    item.setCostPerUnit(r.unitCost());
                }
            }
            case ISSUE -> {
                requireTechnician(r.technicianId());
                if (item.getStockQty().compareTo(qty) < 0) {
                    throw ApiException.badRequest("Only " + item.getStockQty().stripTrailingZeros().toPlainString() + " "
                            + item.getUnit() + " in the store");
                }
                item.setStockQty(item.getStockQty().subtract(qty));
                m.setTechnicianId(r.technicianId());
            }
            case RETURN -> {
                requireTechnician(r.technicianId());
                BigDecimal inHand = inHand(r.technicianId()).getOrDefault(item.getId(), BigDecimal.ZERO);
                if (inHand.compareTo(qty) < 0) throw ApiException.badRequest("Technician only holds " + inHand.toPlainString() + " " + item.getUnit());
                item.setStockQty(item.getStockQty().add(qty));
                m.setTechnicianId(r.technicianId());
            }
            case ADJUST -> {
                BigDecimal next = item.getStockQty().add(qty);
                if (next.signum() < 0) throw ApiException.badRequest("Stock cannot go below zero");
                item.setStockQty(next);
            }
            default -> throw ApiException.badRequest("Unsupported movement");
        }
        movements.save(m);

        // Purchases with a cost become a CHEMICALS / EQUIPMENT expense automatically
        if (r.type() == StockMovement.Type.PURCHASE && m.getUnitCost() != null) {
            Expense e = new Expense();
            e.setDate(Codes.today());
            e.setCategory(item.getCategory() == InventoryItem.Category.EQUIPMENT || item.getCategory() == InventoryItem.Category.PPE
                    ? Expense.Category.EQUIPMENT : Expense.Category.CHEMICALS);
            e.setAmount(m.getUnitCost().multiply(qty).setScale(2, RoundingMode.HALF_UP));
            e.setGstAmount(r.gstAmount() == null ? BigDecimal.ZERO : r.gstAmount());
            e.setVendor(r.vendor());
            e.setDescription("Purchase: " + qty.stripTrailingZeros().toPlainString() + " " + item.getUnit() + " " + item.getName());
            e.setSourceRef("PURCHASE:" + m.getId());
            e.setCreatedBy(createdBy);
            expenses.save(e);
        }
        return m;
    }

    public record UsageLine(Long itemId, BigDecimal quantity) {}

    /** Called when a technician completes a job. Quantities must not exceed what they were issued. */
    @Transactional
    public void recordUsage(Long technicianId, Long bookingId, List<UsageLine> lines) {
        if (lines == null || lines.isEmpty()) return;
        Map<Long, BigDecimal> hand = inHand(technicianId);
        for (UsageLine l : lines) {
            if (l.itemId() == null || l.quantity() == null || l.quantity().signum() <= 0) continue;
            InventoryItem item = items.findById(l.itemId()).orElseThrow(() -> ApiException.notFound("Item"));
            BigDecimal qty = l.quantity().setScale(2, RoundingMode.HALF_UP);
            BigDecimal have = hand.getOrDefault(item.getId(), BigDecimal.ZERO);
            if (have.compareTo(qty) < 0) {
                throw ApiException.badRequest("You only have " + have.stripTrailingZeros().toPlainString() + " " + item.getUnit()
                        + " of " + item.getName() + ". Ask the office to issue more.");
            }
            hand.put(item.getId(), have.subtract(qty));
            StockMovement m = new StockMovement();
            m.setItem(item);
            m.setType(StockMovement.Type.USAGE);
            m.setQuantity(qty);
            m.setTechnicianId(technicianId);
            m.setBookingId(bookingId);
            m.setUnitCost(item.getCostPerUnit());
            m.setCreatedBy(technicianId);
            movements.save(m);
        }
    }

    /** Item id -> quantity a technician is currently carrying (issued - returned - used). */
    @Transactional(readOnly = true)
    public Map<Long, BigDecimal> inHand(Long technicianId) {
        Map<Long, BigDecimal> out = new HashMap<>();
        for (Object[] row : movements.technicianTotals(technicianId)) {
            add(out, (Long) row[0], (StockMovement.Type) row[1], (BigDecimal) row[2]);
        }
        return out;
    }

    public record StockLine(Long itemId, String name, InventoryItem.Unit unit, BigDecimal quantity) {}

    @Transactional(readOnly = true)
    public List<StockLine> inHandLines(Long technicianId) {
        Map<Long, BigDecimal> hand = inHand(technicianId);
        List<StockLine> lines = new ArrayList<>();
        for (InventoryItem i : items.findAllByOrderByNameAsc()) {
            BigDecimal q = hand.get(i.getId());
            if (q != null && q.signum() > 0) lines.add(new StockLine(i.getId(), i.getName(), i.getUnit(), q));
        }
        return lines;
    }

    public record TechnicianStock(Long technicianId, String name, List<StockLine> items) {}

    @Transactional(readOnly = true)
    public List<TechnicianStock> allTechnicianStock() {
        Map<Long, Map<Long, BigDecimal>> byTech = new HashMap<>();
        for (Object[] row : movements.allTechnicianTotals()) {
            add(byTech.computeIfAbsent((Long) row[0], k -> new HashMap<>()), (Long) row[1], (StockMovement.Type) row[2], (BigDecimal) row[3]);
        }
        Map<Long, InventoryItem> itemMap = new HashMap<>();
        for (InventoryItem i : items.findAll()) itemMap.put(i.getId(), i);
        List<TechnicianStock> out = new ArrayList<>();
        for (var u : users.findByRoleOrderByNameAsc(Role.TECHNICIAN)) {
            Map<Long, BigDecimal> hand = byTech.getOrDefault(u.getId(), Map.of());
            List<StockLine> lines = new ArrayList<>();
            hand.forEach((itemId, q) -> {
                InventoryItem i = itemMap.get(itemId);
                if (i != null && q.signum() > 0) lines.add(new StockLine(itemId, i.getName(), i.getUnit(), q));
            });
            lines.sort(Comparator.comparing(StockLine::name));
            out.add(new TechnicianStock(u.getId(), u.getName(), lines));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public List<InventoryItem> lowStock() {
        return items.findByActiveTrueOrderByNameAsc().stream().filter(InventoryItem::isLow).toList();
    }

    private static void add(Map<Long, BigDecimal> map, Long itemId, StockMovement.Type type, BigDecimal qty) {
        BigDecimal signed = switch (type) {
            case ISSUE -> qty;
            case RETURN, USAGE -> qty.negate();
            default -> BigDecimal.ZERO;
        };
        map.merge(itemId, signed, BigDecimal::add);
    }

    private void requireTechnician(Long id) {
        if (id == null || users.findById(id).filter(u -> u.getRole() == Role.TECHNICIAN).isEmpty()) {
            throw ApiException.badRequest("Choose a technician");
        }
    }
}

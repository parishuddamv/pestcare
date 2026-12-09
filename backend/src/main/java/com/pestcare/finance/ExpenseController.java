package com.pestcare.finance;

import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.config.AuthUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/expenses")
public class ExpenseController {

    private final ExpenseRepository expenses;

    public ExpenseController(ExpenseRepository expenses) {
        this.expenses = expenses;
    }

    @GetMapping
    public List<Expense> list(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate f = from != null ? from : Codes.today().withDayOfMonth(1);
        LocalDate t = to != null ? to : Codes.today();
        return expenses.findByDateBetweenOrderByDateDescIdDesc(f, t);
    }

    public record ExpenseRequest(@NotNull LocalDate date,
                                 @NotNull Expense.Category category,
                                 @NotNull @Positive BigDecimal amount,
                                 @PositiveOrZero BigDecimal gstAmount,
                                 @Size(max = 160) String vendor,
                                 @Size(max = 300) String description,
                                 @Size(max = 20) String paymentMode,
                                 Long technicianId) {}

    @PostMapping
    @Transactional
    public Expense create(@Valid @RequestBody ExpenseRequest r) {
        if (r.date().isAfter(Codes.today())) throw ApiException.badRequest("Expense date cannot be in the future");
        Expense e = new Expense();
        e.setDate(r.date());
        e.setCategory(r.category());
        e.setAmount(r.amount());
        e.setGstAmount(r.gstAmount() == null ? BigDecimal.ZERO : r.gstAmount());
        e.setVendor(r.vendor());
        e.setDescription(r.description());
        e.setPaymentMode(r.paymentMode());
        e.setTechnicianId(r.technicianId());
        e.setCreatedBy(AuthUser.current().id());
        return expenses.save(e);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable Long id) {
        Expense e = expenses.findById(id).orElseThrow(() -> ApiException.notFound("Expense"));
        if (e.getSourceRef() != null) {
            throw ApiException.badRequest("This expense was created by a salary payout or stock purchase and cannot be deleted here");
        }
        expenses.delete(e);
        return Map.of("deleted", true);
    }
}

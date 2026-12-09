package com.pestcare.finance;

import com.pestcare.amc.AmcContract;
import com.pestcare.amc.AmcContractRepository;
import com.pestcare.booking.Booking;
import com.pestcare.booking.BookingRepository;
import com.pestcare.common.Codes;
import com.pestcare.inventory.StockMovement;
import com.pestcare.inventory.StockMovementRepository;
import com.pestcare.invoice.Invoice;
import com.pestcare.invoice.InvoiceRepository;
import com.pestcare.user.Address;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

/**
 * Profit and loss from invoices (revenue, before GST) and expenses (before GST), plus breakdowns.
 * Revenue is counted when the invoice is issued (on payment).
 */
@RestController
public class ReportController {

    private final InvoiceRepository invoices;
    private final ExpenseRepository expenses;
    private final BookingRepository bookings;
    private final AmcContractRepository contracts;
    private final StockMovementRepository movements;

    public ReportController(InvoiceRepository invoices, ExpenseRepository expenses, BookingRepository bookings,
                            AmcContractRepository contracts, StockMovementRepository movements) {
        this.invoices = invoices;
        this.expenses = expenses;
        this.bookings = bookings;
        this.contracts = contracts;
        this.movements = movements;
    }

    public record Line(String label, BigDecimal amount, long count) {}

    @GetMapping("/api/admin/reports/pnl")
    @Transactional(readOnly = true)
    public Map<String, Object> pnl(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                   @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate f = from != null ? from : Codes.today().withDayOfMonth(1);
        LocalDate t = to != null ? to : Codes.today();
        List<Invoice> inv = invoices.findByInvoiceDateBetweenOrderByInvoiceDateAscSequenceNoAsc(f, t);
        List<Expense> exp = expenses.findByDateBetweenOrderByDateDescIdDesc(f, t);

        BigDecimal revenue = sum(inv.stream().map(Invoice::getTaxableAmount));
        BigDecimal outputGst = sum(inv.stream().map(i -> i.getCgst().add(i.getSgst()).add(i.getIgst())));
        BigDecimal expenseTotal = sum(exp.stream().map(Expense::getAmount));
        BigDecimal inputGst = sum(exp.stream().map(e -> e.getGstAmount() == null ? BigDecimal.ZERO : e.getGstAmount()));

        Map<String, BigDecimal> byCategory = new TreeMap<>();
        for (Expense e : exp) byCategory.merge(e.getCategory().name(), e.getAmount(), BigDecimal::add);

        // Revenue breakdowns
        Map<String, BigDecimal[]> byService = new TreeMap<>();
        Map<String, BigDecimal[]> byArea = new TreeMap<>();
        Map<String, BigDecimal[]> byTech = new TreeMap<>();
        BigDecimal amcRevenue = BigDecimal.ZERO;
        for (Invoice i : inv) {
            String service;
            Address address;
            String tech;
            if (i.getBookingId() != null) {
                Booking b = bookings.findById(i.getBookingId()).orElse(null);
                if (b == null) continue;
                service = b.getService().getName();
                address = b.getAddress();
                tech = b.getTechnician() == null ? "Unassigned" : b.getTechnician().getName();
            } else {
                AmcContract c = contracts.findById(i.getContractId()).orElse(null);
                if (c == null) continue;
                service = c.getService().getName() + " (AMC)";
                address = c.getAddress();
                tech = "Annual contracts";
                amcRevenue = amcRevenue.add(i.getTaxableAmount());
            }
            add(byService, service, i.getTaxableAmount());
            add(byArea, area(address), i.getTaxableAmount());
            add(byTech, tech, i.getTaxableAmount());
        }

        // Estimated chemical cost of jobs (usage x cost per unit); informational, purchases are already in expenses
        BigDecimal chemicalUsage = BigDecimal.ZERO;
        for (StockMovement m : movements.findByTypeAndCreatedAtBetween(StockMovement.Type.USAGE, f.atStartOfDay(), t.atTime(23, 59, 59))) {
            if (m.getUnitCost() != null) chemicalUsage = chemicalUsage.add(m.getUnitCost().multiply(m.getQuantity()));
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("from", f);
        out.put("to", t);
        out.put("revenue", revenue);
        out.put("amcRevenue", amcRevenue);
        out.put("invoiceCount", inv.size());
        out.put("outputGst", outputGst);
        out.put("expenses", expenseTotal);
        out.put("inputGst", inputGst);
        out.put("netGstPayable", outputGst.subtract(inputGst));
        out.put("profit", revenue.subtract(expenseTotal));
        out.put("marginPercent", revenue.signum() == 0 ? 0 :
                revenue.subtract(expenseTotal).multiply(BigDecimal.valueOf(100)).divide(revenue, 1, RoundingMode.HALF_UP));
        out.put("expensesByCategory", byCategory);
        out.put("byService", lines(byService));
        out.put("byArea", lines(byArea));
        out.put("byTechnician", lines(byTech));
        out.put("chemicalUsageCost", chemicalUsage.setScale(2, RoundingMode.HALF_UP));
        return out;
    }

    public record MonthRow(String month, BigDecimal revenue, BigDecimal expenses, BigDecimal profit) {}

    /** Revenue, expenses and profit for each of the last N months. */
    @GetMapping("/api/admin/reports/monthly")
    @Transactional(readOnly = true)
    public List<MonthRow> monthly(@RequestParam(defaultValue = "12") int months) {
        int n = Math.max(1, Math.min(months, 36));
        YearMonth now = YearMonth.now(Codes.IST);
        List<MonthRow> rows = new ArrayList<>();
        for (int i = n - 1; i >= 0; i--) {
            YearMonth m = now.minusMonths(i);
            LocalDate f = m.atDay(1);
            LocalDate t = m.atEndOfMonth();
            BigDecimal rev = sum(invoices.findByInvoiceDateBetweenOrderByInvoiceDateAscSequenceNoAsc(f, t).stream().map(Invoice::getTaxableAmount));
            BigDecimal exp = sum(expenses.findByDateBetweenOrderByDateDescIdDesc(f, t).stream().map(Expense::getAmount));
            rows.add(new MonthRow(m.toString(), rev, exp, rev.subtract(exp)));
        }
        return rows;
    }

    @GetMapping("/api/admin/reports/pnl.csv")
    public ResponseEntity<byte[]> pnlCsv(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                         @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        Map<String, Object> p = pnl(from, to);
        StringBuilder sb = new StringBuilder("Section,Item,Amount\n");
        sb.append("Summary,Revenue (before GST),").append(p.get("revenue")).append('\n');
        sb.append("Summary,Expenses (before GST),").append(p.get("expenses")).append('\n');
        sb.append("Summary,Profit,").append(p.get("profit")).append('\n');
        sb.append("GST,Output GST collected,").append(p.get("outputGst")).append('\n');
        sb.append("GST,Input GST paid,").append(p.get("inputGst")).append('\n');
        sb.append("GST,Net GST payable,").append(p.get("netGstPayable")).append('\n');
        @SuppressWarnings("unchecked")
        Map<String, BigDecimal> cats = (Map<String, BigDecimal>) p.get("expensesByCategory");
        cats.forEach((k, v) -> sb.append("Expenses,").append(k).append(',').append(v).append('\n'));
        @SuppressWarnings("unchecked")
        List<Line> services = (List<Line>) p.get("byService");
        for (Line l : services) sb.append("Revenue by service,\"").append(l.label().replace("\"", "\"\"")).append("\",").append(l.amount()).append('\n');
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("pnl_" + from + "_" + to + ".csv").build().toString())
                .body(sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    /** Locality from the address (the "Area / Landmark" line), falling back to PIN code. */
    static String area(Address a) {
        if (a.getLine2() != null && !a.getLine2().isBlank()) {
            String first = a.getLine2().split(",")[0].trim();
            if (!first.isEmpty()) return first;
        }
        return a.getPincode();
    }

    private static void add(Map<String, BigDecimal[]> map, String key, BigDecimal amount) {
        BigDecimal[] v = map.computeIfAbsent(key, k -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO});
        v[0] = v[0].add(amount);
        v[1] = v[1].add(BigDecimal.ONE);
    }

    private static List<Line> lines(Map<String, BigDecimal[]> map) {
        List<Line> out = new ArrayList<>();
        map.forEach((k, v) -> out.add(new Line(k, v[0], v[1].longValue())));
        out.sort(Comparator.comparing(Line::amount).reversed());
        return out;
    }

    private static BigDecimal sum(java.util.stream.Stream<BigDecimal> s) {
        return s.reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}

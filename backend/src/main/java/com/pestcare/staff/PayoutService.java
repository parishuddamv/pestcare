package com.pestcare.staff;

import com.pestcare.booking.Booking;
import com.pestcare.booking.BookingRepository;
import com.pestcare.booking.BookingStatus;
import com.pestcare.booking.PaymentStatus;
import com.pestcare.common.ApiException;
import com.pestcare.finance.Expense;
import com.pestcare.finance.ExpenseRepository;
import com.pestcare.user.Role;
import com.pestcare.user.User;
import com.pestcare.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.*;

/**
 * Monthly performance and pay. Net = salary + jobs x incentive - unpaid leave (salary / working days per day),
 * plus any adjustment entered when paying.
 */
@Service
public class PayoutService {

    private final UserRepository users;
    private final BookingRepository bookings;
    private final AttendanceService attendance;
    private final PayoutRepository payouts;
    private final ExpenseRepository expenses;

    public PayoutService(UserRepository users, BookingRepository bookings, AttendanceService attendance,
                         PayoutRepository payouts, ExpenseRepository expenses) {
        this.users = users;
        this.bookings = bookings;
        this.attendance = attendance;
        this.payouts = payouts;
        this.expenses = expenses;
    }

    public record Performance(int jobsCompleted, Double averageRating, int ratedJobs,
                              BigDecimal cashCollected, BigDecimal revenue, double onTimeStartPercent) {}

    public record PayRow(Long userId, String name, Role role, int presentDays, int workingDays, int paidLeaveDays,
                         int unpaidLeaveDays, int absentDays, Performance performance,
                         BigDecimal baseSalary, BigDecimal incentive, BigDecimal deduction, BigDecimal netAmount,
                         boolean paid, BigDecimal paidAmount, LocalDateTime paidAt) {}

    @Transactional(readOnly = true)
    public Performance performance(Long technicianId, YearMonth month) {
        LocalDateTime from = month.atDay(1).atStartOfDay();
        LocalDateTime to = month.atEndOfMonth().atTime(23, 59, 59);
        List<Booking> done = bookings.findByTechnicianIdAndCompletedAtBetween(technicianId, from, to).stream()
                .filter(b -> b.getStatus() == BookingStatus.COMPLETED).toList();
        int rated = 0;
        int ratingSum = 0;
        int onTime = 0;
        BigDecimal cash = BigDecimal.ZERO;
        BigDecimal revenue = BigDecimal.ZERO;
        for (Booking b : done) {
            if (b.getRating() != null) {
                rated++;
                ratingSum += b.getRating();
            }
            if ((b.getPaymentMode() == Booking.PaymentMode.CASH || b.getPaymentMode() == Booking.PaymentMode.UPI_DIRECT)
                    && b.getPaymentStatus() == PaymentStatus.PAID) {
                cash = cash.add(b.getTotalAmount());
            }
            revenue = revenue.add(b.getSubtotal());
            if (b.getStartedAt() != null) {
                int slotEndHour = Integer.parseInt(b.getTimeSlot().substring(6, 8));
                if (b.getStartedAt().toLocalDate().equals(b.getScheduledDate()) && b.getStartedAt().getHour() < slotEndHour) onTime++;
            }
        }
        Double avg = rated == 0 ? null : Math.round(ratingSum * 10.0 / rated) / 10.0;
        double onTimePct = done.isEmpty() ? 0 : Math.round(onTime * 1000.0 / done.size()) / 10.0;
        return new Performance(done.size(), avg, rated, cash, revenue, onTimePct);
    }

    @Transactional(readOnly = true)
    public List<PayRow> month(YearMonth month) {
        Map<Long, AttendanceService.MonthRow> att = new HashMap<>();
        for (AttendanceService.MonthRow r : attendance.monthReport(month)) att.put(r.userId(), r);
        Map<Long, Payout> paid = new HashMap<>();
        for (Payout p : payouts.findByMonth(month.toString())) paid.put(p.getUserId(), p);

        List<PayRow> rows = new ArrayList<>();
        for (Role r : Role.values()) {
            if (!r.isStaff()) continue;
            for (User u : users.findByRoleOrderByNameAsc(r)) {
                if (!u.isActive() && !paid.containsKey(u.getId())) continue;
                rows.add(row(u, month, att.get(u.getId()), paid.get(u.getId())));
            }
        }
        return rows;
    }

    private PayRow row(User u, YearMonth month, AttendanceService.MonthRow a, Payout p) {
        int working = AttendanceService.workingDays(month);
        Performance perf = u.getRole() == Role.TECHNICIAN ? performance(u.getId(), month)
                : new Performance(0, null, 0, BigDecimal.ZERO, BigDecimal.ZERO, 0);
        BigDecimal base = nz(u.getMonthlySalary());
        BigDecimal incentive = nz(u.getIncentivePerJob()).multiply(BigDecimal.valueOf(perf.jobsCompleted()));
        int unpaid = a == null ? 0 : a.unpaidLeaveDays();
        BigDecimal deduction = working == 0 ? BigDecimal.ZERO
                : base.multiply(BigDecimal.valueOf(unpaid)).divide(BigDecimal.valueOf(working), 2, RoundingMode.HALF_UP);
        BigDecimal net = base.add(incentive).subtract(deduction).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        return new PayRow(u.getId(), u.getName(), u.getRole(),
                a == null ? 0 : a.presentDays(), working, a == null ? 0 : a.paidLeaveDays(), unpaid,
                a == null ? 0 : a.absentDays(), perf, base, incentive.setScale(2, RoundingMode.HALF_UP), deduction, net,
                p != null, p == null ? null : p.getNetAmount(), p == null ? null : p.getPaidAt());
    }

    public record PayRequest(Long userId, String month, BigDecimal adjustment, String paymentMode, String note) {}

    /** Records the salary payment and books it as a SALARY expense. */
    @Transactional
    public Payout pay(PayRequest req, Long paidBy) {
        if (req.userId() == null || req.month() == null) throw ApiException.badRequest("userId and month are required");
        YearMonth month = YearMonth.parse(req.month());
        if (payouts.findByUserIdAndMonth(req.userId(), month.toString()).isPresent()) {
            throw ApiException.conflict("Already paid for " + month);
        }
        User u = users.findById(req.userId()).filter(x -> x.getRole().isStaff()).orElseThrow(() -> ApiException.notFound("Staff member"));
        AttendanceService.MonthRow a = attendance.monthReport(month).stream()
                .filter(r -> r.userId().equals(u.getId())).findFirst().orElse(null);
        PayRow r = row(u, month, a, null);
        BigDecimal adjustment = nz(req.adjustment()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal net = r.netAmount().add(adjustment);
        if (net.signum() <= 0) throw ApiException.badRequest("Net amount must be more than zero");

        Payout p = new Payout();
        p.setUserId(u.getId());
        p.setMonth(month.toString());
        p.setBaseSalary(r.baseSalary());
        p.setIncentive(r.incentive());
        p.setDeduction(r.deduction());
        p.setAdjustment(adjustment);
        p.setNetAmount(net);
        p.setJobsCompleted(r.performance().jobsCompleted());
        p.setPaymentMode(req.paymentMode() == null || req.paymentMode().isBlank() ? "BANK_TRANSFER" : req.paymentMode());
        p.setNote(req.note());
        payouts.save(p);

        Expense e = new Expense();
        e.setDate(com.pestcare.common.Codes.today());
        e.setCategory(Expense.Category.SALARY);
        e.setAmount(net);
        e.setVendor(u.getName());
        e.setDescription("Salary " + month + (u.getRole() == Role.TECHNICIAN ? " (" + r.performance().jobsCompleted() + " jobs)" : ""));
        e.setPaymentMode(p.getPaymentMode());
        e.setTechnicianId(u.getRole() == Role.TECHNICIAN ? u.getId() : null);
        e.setSourceRef("PAYOUT:" + p.getId());
        e.setCreatedBy(paidBy);
        expenses.save(e);
        p.setExpenseId(e.getId());
        return p;
    }

    private static BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}

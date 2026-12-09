package com.pestcare.staff;

import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.notification.NotificationEvent;
import com.pestcare.notification.Notifier;
import com.pestcare.user.Role;
import com.pestcare.user.User;
import com.pestcare.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.*;

@Service
public class AttendanceService {

    private static final List<LeaveRequest.Status> ACTIVE_LEAVE = List.of(LeaveRequest.Status.PENDING, LeaveRequest.Status.APPROVED);

    private final AttendanceRepository attendance;
    private final LeaveRequestRepository leaves;
    private final UserRepository users;
    private final Notifier notifier;

    public AttendanceService(AttendanceRepository attendance, LeaveRequestRepository leaves, UserRepository users,
                             Notifier notifier) {
        this.attendance = attendance;
        this.leaves = leaves;
        this.users = users;
        this.notifier = notifier;
    }

    // ---------------------------------------------------------------- self service

    @Transactional
    public Attendance checkIn(Long userId, Double lat, Double lng) {
        LocalDate today = Codes.today();
        if (attendance.findByUserIdAndWorkDate(userId, today).isPresent()) throw ApiException.badRequest("Already checked in today");
        if (onApprovedLeave(userId, today)) throw ApiException.badRequest("You are on approved leave today");
        Attendance a = new Attendance();
        a.setUserId(userId);
        a.setWorkDate(today);
        a.setCheckInAt(LocalDateTime.now(Codes.IST));
        a.setCheckInLat(lat);
        a.setCheckInLng(lng);
        return attendance.save(a);
    }

    @Transactional
    public Attendance checkOut(Long userId, Double lat, Double lng) {
        Attendance a = attendance.findByUserIdAndWorkDate(userId, Codes.today())
                .orElseThrow(() -> ApiException.badRequest("You have not checked in today"));
        if (a.getCheckOutAt() != null) throw ApiException.badRequest("Already checked out");
        a.setCheckOutAt(LocalDateTime.now(Codes.IST));
        a.setCheckOutLat(lat);
        a.setCheckOutLng(lng);
        return a;
    }

    /** True while checked in and not yet checked out today. */
    @Transactional(readOnly = true)
    public boolean onShift(Long userId) {
        return attendance.findByUserIdAndWorkDate(userId, Codes.today()).map(a -> a.getCheckOutAt() == null).orElse(false);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> myMonth(Long userId, YearMonth month) {
        List<Attendance> days = attendance.findByUserIdAndWorkDateBetweenOrderByWorkDateAsc(userId, month.atDay(1), month.atEndOfMonth());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("today", attendance.findByUserIdAndWorkDate(userId, Codes.today()).orElse(null));
        m.put("days", days);
        m.put("presentDays", days.size());
        m.put("workingDays", workingDays(month));
        return m;
    }

    public record LeaveInput(LocalDate fromDate, LocalDate toDate, LeaveRequest.Type type, String reason) {}

    @Transactional
    public LeaveRequest applyLeave(Long userId, LeaveInput in) {
        if (in.fromDate() == null || in.toDate() == null || in.type() == null) throw ApiException.badRequest("Dates and leave type are required");
        if (in.toDate().isBefore(in.fromDate())) throw ApiException.badRequest("End date is before start date");
        if (in.fromDate().isBefore(Codes.today().minusDays(7))) throw ApiException.badRequest("Leave can be applied up to 7 days back");
        if (in.fromDate().plusDays(30).isBefore(in.toDate())) throw ApiException.badRequest("Apply for at most 31 days at a time");
        if (!leaves.overlappingForUser(userId, ACTIVE_LEAVE, in.fromDate(), in.toDate()).isEmpty()) {
            throw ApiException.conflict("You already have leave on some of these dates");
        }
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        LeaveRequest l = new LeaveRequest();
        l.setUser(u);
        l.setFromDate(in.fromDate());
        l.setToDate(in.toDate());
        l.setType(in.type());
        l.setReason(in.reason() == null || in.reason().isBlank() ? null : in.reason().trim());
        return leaves.save(l);
    }

    @Transactional
    public LeaveRequest cancelLeave(Long userId, Long leaveId) {
        LeaveRequest l = leaves.findById(leaveId).filter(x -> x.getUser().getId().equals(userId))
                .orElseThrow(() -> ApiException.notFound("Leave"));
        if (l.getStatus() != LeaveRequest.Status.PENDING && !(l.getStatus() == LeaveRequest.Status.APPROVED
                && l.getFromDate().isAfter(Codes.today()))) {
            throw ApiException.badRequest("Only pending or future leave can be cancelled");
        }
        l.setStatus(LeaveRequest.Status.CANCELLED);
        return l;
    }

    // ---------------------------------------------------------------- office

    @Transactional
    public LeaveRequest decide(Long leaveId, boolean approve, String note, Long deciderId) {
        LeaveRequest l = leaves.findById(leaveId).orElseThrow(() -> ApiException.notFound("Leave"));
        if (l.getStatus() != LeaveRequest.Status.PENDING) throw ApiException.badRequest("This request was already " + l.getStatus());
        l.setStatus(approve ? LeaveRequest.Status.APPROVED : LeaveRequest.Status.REJECTED);
        l.setDecidedBy(deciderId);
        l.setDecidedAt(LocalDateTime.now());
        l.setDecisionNote(note == null || note.isBlank() ? null : note.trim());
        notifier.send(l.getUser().getPhone(), NotificationEvent.LEAVE_DECIDED, l.getUser().getName(),
                l.getFromDate() + " to " + l.getToDate(), approve ? "approved" : "rejected");
        return l;
    }

    @Transactional(readOnly = true)
    public boolean onApprovedLeave(Long userId, LocalDate date) {
        return !leaves.overlappingForUser(userId, List.of(LeaveRequest.Status.APPROVED), date, date).isEmpty();
    }

    @Transactional(readOnly = true)
    public Set<Long> usersOnLeave(LocalDate date) {
        Set<Long> ids = new HashSet<>();
        for (LeaveRequest l : leaves.overlapping(LeaveRequest.Status.APPROVED, date, date)) ids.add(l.getUser().getId());
        return ids;
    }

    public record DayRow(Long userId, String name, String phone, Role role, String status,
                         LocalDateTime checkInAt, LocalDateTime checkOutAt) {}

    /** Who is present, on leave or absent on a given day. */
    @Transactional(readOnly = true)
    public List<DayRow> board(LocalDate date) {
        Map<Long, Attendance> byUser = new HashMap<>();
        for (Attendance a : attendance.findByWorkDate(date)) byUser.put(a.getUserId(), a);
        Set<Long> onLeave = usersOnLeave(date);
        List<DayRow> rows = new ArrayList<>();
        for (Role r : Role.values()) {
            if (!r.isStaff()) continue;
            for (User u : users.findByRoleOrderByNameAsc(r)) {
                if (!u.isActive()) continue;
                Attendance a = byUser.get(u.getId());
                String status = a != null ? (a.getCheckOutAt() == null ? "ON_DUTY" : "CHECKED_OUT")
                        : onLeave.contains(u.getId()) ? "ON_LEAVE"
                        : date.getDayOfWeek() == DayOfWeek.SUNDAY ? "WEEKLY_OFF" : "ABSENT";
                rows.add(new DayRow(u.getId(), u.getName(), u.getPhone(), u.getRole(), status,
                        a == null ? null : a.getCheckInAt(), a == null ? null : a.getCheckOutAt()));
            }
        }
        return rows;
    }

    public record MonthRow(Long userId, String name, Role role, int presentDays, int paidLeaveDays,
                           int unpaidLeaveDays, int absentDays, int workingDays) {}

    @Transactional(readOnly = true)
    public List<MonthRow> monthReport(YearMonth month) {
        LocalDate from = month.atDay(1);
        LocalDate to = month.atEndOfMonth();
        LocalDate countUntil = to.isAfter(Codes.today()) ? Codes.today() : to;
        Map<Long, Integer> present = new HashMap<>();
        for (Attendance a : attendance.findByWorkDateBetween(from, to)) present.merge(a.getUserId(), 1, Integer::sum);
        Map<Long, int[]> leaveDays = new HashMap<>(); // [paid, unpaid]
        for (LeaveRequest l : leaves.overlapping(LeaveRequest.Status.APPROVED, from, to)) {
            int[] d = leaveDays.computeIfAbsent(l.getUser().getId(), k -> new int[2]);
            d[l.getType() == LeaveRequest.Type.UNPAID ? 1 : 0] += l.daysWithin(from, to);
        }
        int elapsedWorking = countUntil.isBefore(from) ? 0 : workingDaysBetween(from, countUntil);
        List<MonthRow> rows = new ArrayList<>();
        for (Role r : Role.values()) {
            if (!r.isStaff()) continue;
            for (User u : users.findByRoleOrderByNameAsc(r)) {
                if (!u.isActive()) continue;
                int p = present.getOrDefault(u.getId(), 0);
                int[] ld = leaveDays.getOrDefault(u.getId(), new int[2]);
                int absent = Math.max(0, elapsedWorking - p - ld[0] - ld[1]);
                rows.add(new MonthRow(u.getId(), u.getName(), u.getRole(), p, ld[0], ld[1], absent, workingDays(month)));
            }
        }
        return rows;
    }

    /** Days in the month excluding Sundays. */
    public static int workingDays(YearMonth month) {
        return workingDaysBetween(month.atDay(1), month.atEndOfMonth());
    }

    static int workingDaysBetween(LocalDate from, LocalDate to) {
        int n = 0;
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) if (d.getDayOfWeek() != DayOfWeek.SUNDAY) n++;
        return n;
    }
}

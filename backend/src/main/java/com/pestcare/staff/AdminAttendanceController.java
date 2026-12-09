package com.pestcare.staff;

import com.pestcare.common.Codes;
import com.pestcare.config.AuthUser;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@RestController
public class AdminAttendanceController {

    private final AttendanceService service;
    private final LeaveRequestRepository leaves;

    public AdminAttendanceController(AttendanceService service, LeaveRequestRepository leaves) {
        this.service = service;
        this.leaves = leaves;
    }

    @GetMapping("/api/admin/attendance")
    public List<AttendanceService.DayRow> board(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.board(date != null ? date : Codes.today());
    }

    @GetMapping("/api/admin/attendance/report")
    public List<AttendanceService.MonthRow> report(@RequestParam(required = false) String month) {
        return service.monthReport(month != null ? YearMonth.parse(month) : YearMonth.now(Codes.IST));
    }

    @GetMapping("/api/admin/leaves")
    @Transactional(readOnly = true)
    public List<LeaveDto> list(@RequestParam(required = false) LeaveRequest.Status status) {
        return (status == null ? leaves.findTop200ByOrderByCreatedAtDesc() : leaves.findByStatusOrderByCreatedAtAsc(status))
                .stream().map(LeaveDto::of).toList();
    }

    public record Decision(String note) {}

    @PostMapping("/api/admin/leaves/{id}/approve")
    public LeaveDto approve(@PathVariable Long id, @RequestBody(required = false) Decision d) {
        return LeaveDto.of(service.decide(id, true, d == null ? null : d.note(), AuthUser.current().id()));
    }

    @PostMapping("/api/admin/leaves/{id}/reject")
    public LeaveDto reject(@PathVariable Long id, @RequestBody(required = false) Decision d) {
        return LeaveDto.of(service.decide(id, false, d == null ? null : d.note(), AuthUser.current().id()));
    }
}

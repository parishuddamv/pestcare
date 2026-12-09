package com.pestcare.staff;

import com.pestcare.user.Role;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record LeaveDto(Long id, Long userId, String userName, Role role, LocalDate fromDate, LocalDate toDate,
                       LeaveRequest.Type type, String reason, LeaveRequest.Status status, String decisionNote,
                       LocalDateTime decidedAt, LocalDateTime createdAt, int days) {

    public static LeaveDto of(LeaveRequest l) {
        return new LeaveDto(l.getId(), l.getUser().getId(), l.getUser().getName(), l.getUser().getRole(),
                l.getFromDate(), l.getToDate(), l.getType(), l.getReason(), l.getStatus(), l.getDecisionNote(),
                l.getDecidedAt(), l.getCreatedAt(), l.daysWithin(l.getFromDate(), l.getToDate()));
    }
}

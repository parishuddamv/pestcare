package com.pestcare.staff;

import com.pestcare.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "leave_requests")
@Getter
@Setter
public class LeaveRequest {

    public enum Type { CASUAL, SICK, EARNED, UNPAID }

    public enum Status { PENDING, APPROVED, REJECTED, CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    private LocalDate fromDate;
    private LocalDate toDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "leave_type")
    private Type type;

    private String reason;

    @Enumerated(EnumType.STRING)
    private Status status = Status.PENDING;

    private Long decidedBy;
    private LocalDateTime decidedAt;
    private String decisionNote;
    private LocalDateTime createdAt = LocalDateTime.now();

    /** Days of this leave that fall inside [from, to], excluding Sundays. */
    public int daysWithin(LocalDate from, LocalDate to) {
        LocalDate start = fromDate.isBefore(from) ? from : fromDate;
        LocalDate end = toDate.isAfter(to) ? to : toDate;
        int days = 0;
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            if (d.getDayOfWeek() != java.time.DayOfWeek.SUNDAY) days++;
        }
        return days;
    }

    public boolean covers(LocalDate d) {
        return !d.isBefore(fromDate) && !d.isAfter(toDate);
    }
}

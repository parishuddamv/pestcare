package com.pestcare.staff;

import com.pestcare.booking.Booking;
import com.pestcare.booking.BookingRepository;
import com.pestcare.booking.BookingStatus;
import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.config.AuthUser;
import com.pestcare.user.AccessService;
import com.pestcare.user.Role;
import com.pestcare.user.User;
import com.pestcare.user.UserRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.*;

@RestController
public class TrackingController {

    /** Positions older than this are shown as stale. */
    private static final int FRESH_MINUTES = 15;

    private final TechnicianLocationRepository locations;
    private final BookingRepository bookings;
    private final UserRepository users;
    private final AttendanceService attendance;
    private final AccessService access;

    public TrackingController(TechnicianLocationRepository locations, BookingRepository bookings, UserRepository users,
                              AttendanceService attendance, AccessService access) {
        this.locations = locations;
        this.bookings = bookings;
        this.users = users;
        this.attendance = attendance;
        this.access = access;
    }

    public record TechPin(Long userId, String name, String phone, String status, Double lat, Double lng,
                          LocalDateTime updatedAt, boolean fresh, String currentJob) {}

    public record JobPin(Long bookingId, String bookingNo, String serviceName, String timeSlot, BookingStatus status,
                         Double lat, Double lng, String address, String technicianName, boolean onTheWay) {}

    /** Office live map: technicians' last positions and today's jobs. */
    @GetMapping("/api/admin/tracking")
    @Transactional(readOnly = true)
    public Map<String, Object> live() {
        LocalDateTime freshAfter = LocalDateTime.now().minusMinutes(FRESH_MINUTES);
        Map<Long, String> statusByUser = new HashMap<>();
        for (AttendanceService.DayRow r : attendance.board(Codes.today())) statusByUser.put(r.userId(), r.status());

        List<Booking> today = bookings.findByScheduledDateAndStatusIn(Codes.today(),
                EnumSet.of(BookingStatus.CONFIRMED, BookingStatus.ASSIGNED, BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED));
        Map<Long, String> currentJob = new HashMap<>();
        for (Booking b : today) {
            if (b.getTechnician() != null && (b.getStatus() == BookingStatus.IN_PROGRESS || b.getOnTheWayAt() != null
                    && b.getStatus() == BookingStatus.ASSIGNED)) {
                currentJob.put(b.getTechnician().getId(), b.getBookingNo() + (b.getStatus() == BookingStatus.IN_PROGRESS ? " (working)" : " (on the way)"));
            }
        }

        List<TechPin> techs = new ArrayList<>();
        for (User u : users.findByRoleOrderByNameAsc(Role.TECHNICIAN)) {
            if (!u.isActive()) continue;
            Optional<TechnicianLocation> loc = locations.findById(u.getId());
            techs.add(new TechPin(u.getId(), u.getName(), u.getPhone(), statusByUser.getOrDefault(u.getId(), "ABSENT"),
                    loc.map(TechnicianLocation::getLat).orElse(null), loc.map(TechnicianLocation::getLng).orElse(null),
                    loc.map(TechnicianLocation::getUpdatedAt).orElse(null),
                    loc.map(l -> l.getUpdatedAt().isAfter(freshAfter)).orElse(false), currentJob.get(u.getId())));
        }
        List<JobPin> jobs = today.stream().map(b -> new JobPin(b.getId(), b.getBookingNo(), b.getService().getName(),
                b.getTimeSlot(), b.getStatus(), b.getAddress().getLat(), b.getAddress().getLng(), b.getAddress().singleLine(),
                b.getTechnician() == null ? null : b.getTechnician().getName(), b.getOnTheWayAt() != null)).toList();
        return Map.of("technicians", techs, "jobs", jobs);
    }

    /** Customer tracking link: the technician's position while they are on the way to this booking. */
    @GetMapping("/api/bookings/{id}/tracking")
    @Transactional(readOnly = true)
    public Map<String, Object> customer(@PathVariable Long id) {
        AuthUser me = AuthUser.current();
        Booking b = bookings.findById(id).orElseThrow(() -> ApiException.notFound("Booking"));
        boolean allowed = me.isOffice() || b.getCustomer().getId().equals(me.id()) || access.canSeeAddress(me, b.getAddress());
        if (!allowed) throw ApiException.notFound("Booking");
        if (b.getTechnician() == null || b.getOnTheWayAt() == null || b.getStatus() != BookingStatus.ASSIGNED) {
            return Map.of("available", false);
        }
        Optional<TechnicianLocation> loc = locations.findById(b.getTechnician().getId())
                .filter(l -> l.getUpdatedAt().isAfter(LocalDateTime.now().minusMinutes(FRESH_MINUTES)));
        if (loc.isEmpty()) return Map.of("available", false, "onTheWay", true);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("available", true);
        m.put("lat", loc.get().getLat());
        m.put("lng", loc.get().getLng());
        m.put("updatedAt", loc.get().getUpdatedAt());
        m.put("technicianName", b.getTechnician().getName());
        if (b.getAddress().getLat() != null) {
            m.put("destLat", b.getAddress().getLat());
            m.put("destLng", b.getAddress().getLng());
        }
        return m;
    }
}

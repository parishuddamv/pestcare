package com.pestcare.staff;

import com.pestcare.booking.BookingRepository;
import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.config.AuthUser;
import com.pestcare.inventory.InventoryService;
import com.pestcare.user.Role;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;

/** Every staff member (office and technicians): own attendance, leave, performance; technicians: location and stock. */
@RestController
@RequestMapping("/api/staff/me")
public class StaffSelfController {

    private final AttendanceService attendance;
    private final LeaveRequestRepository leaves;
    private final PayoutService payouts;
    private final InventoryService inventory;
    private final TechnicianLocationRepository locations;
    private final BookingRepository bookings;

    public StaffSelfController(AttendanceService attendance, LeaveRequestRepository leaves, PayoutService payouts,
                               InventoryService inventory, TechnicianLocationRepository locations, BookingRepository bookings) {
        this.attendance = attendance;
        this.leaves = leaves;
        this.payouts = payouts;
        this.inventory = inventory;
        this.locations = locations;
        this.bookings = bookings;
    }

    public record GeoPoint(Double lat, Double lng, Double accuracy, Long bookingId) {}

    @PostMapping("/check-in")
    public Attendance checkIn(@RequestBody(required = false) GeoPoint p) {
        return attendance.checkIn(AuthUser.current().id(), p == null ? null : p.lat(), p == null ? null : p.lng());
    }

    @PostMapping("/check-out")
    public Attendance checkOut(@RequestBody(required = false) GeoPoint p) {
        return attendance.checkOut(AuthUser.current().id(), p == null ? null : p.lat(), p == null ? null : p.lng());
    }

    @GetMapping("/attendance")
    public Map<String, Object> myAttendance(@RequestParam(required = false) String month) {
        return attendance.myMonth(AuthUser.current().id(), month != null ? YearMonth.parse(month) : YearMonth.now(Codes.IST));
    }

    @GetMapping("/leaves")
    @Transactional(readOnly = true)
    public List<LeaveDto> myLeaves() {
        return leaves.findByUserIdOrderByFromDateDesc(AuthUser.current().id()).stream().map(LeaveDto::of).toList();
    }

    @PostMapping("/leaves")
    public LeaveDto apply(@RequestBody AttendanceService.LeaveInput in) {
        return LeaveDto.of(attendance.applyLeave(AuthUser.current().id(), in));
    }

    @PostMapping("/leaves/{id}/cancel")
    public LeaveDto cancel(@PathVariable Long id) {
        return LeaveDto.of(attendance.cancelLeave(AuthUser.current().id(), id));
    }

    @GetMapping("/performance")
    public PayoutService.Performance performance(@RequestParam(required = false) String month) {
        return payouts.performance(AuthUser.current().id(), month != null ? YearMonth.parse(month) : YearMonth.now(Codes.IST));
    }

    /** Technicians send their position every minute or so while the app is open and they are on shift. */
    @PostMapping("/location")
    @Transactional
    public Map<String, Object> location(@RequestBody GeoPoint p) {
        AuthUser me = AuthUser.current();
        if (me.role() != Role.TECHNICIAN) throw ApiException.forbidden();
        if (p == null || p.lat() == null || p.lng() == null
                || Math.abs(p.lat()) > 90 || Math.abs(p.lng()) > 180) throw ApiException.badRequest("Invalid location");
        if (!attendance.onShift(me.id())) throw ApiException.badRequest("Check in to start sharing your location");
        Long bookingId = p.bookingId();
        if (bookingId != null && bookings.findById(bookingId)
                .filter(b -> b.getTechnician() != null && b.getTechnician().getId().equals(me.id())).isEmpty()) {
            bookingId = null;
        }
        TechnicianLocation loc = locations.findById(me.id()).orElseGet(() -> {
            TechnicianLocation l = new TechnicianLocation();
            l.setUserId(me.id());
            return l;
        });
        loc.setLat(p.lat());
        loc.setLng(p.lng());
        loc.setAccuracy(p.accuracy());
        loc.setBookingId(bookingId);
        loc.setUpdatedAt(LocalDateTime.now());
        locations.save(loc);
        return Map.of("ok", true);
    }

    @GetMapping("/stock")
    public List<InventoryService.StockLine> stock() {
        return inventory.inHandLines(AuthUser.current().id());
    }
}

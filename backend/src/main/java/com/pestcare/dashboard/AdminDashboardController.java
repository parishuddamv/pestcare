package com.pestcare.dashboard;

import com.pestcare.amc.AmcContract;
import com.pestcare.amc.AmcContractRepository;
import com.pestcare.booking.BookingRepository;
import com.pestcare.booking.BookingStatus;
import com.pestcare.booking.PaymentStatus;
import com.pestcare.common.Codes;
import com.pestcare.enquiry.Enquiry;
import com.pestcare.enquiry.EnquiryRepository;
import com.pestcare.inventory.InventoryService;
import com.pestcare.staff.AttendanceService;
import com.pestcare.staff.LeaveRequest;
import com.pestcare.staff.LeaveRequestRepository;
import com.pestcare.invoice.InvoiceRepository;
import com.pestcare.notification.NotificationLog;
import com.pestcare.notification.NotificationLogRepository;
import com.pestcare.user.AddressRepository;
import com.pestcare.user.AuthService;
import com.pestcare.user.Role;
import com.pestcare.user.UserDtos.AddressDto;
import com.pestcare.user.UserDtos.UserDto;
import com.pestcare.user.UserRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

import static com.pestcare.booking.BookingStatus.*;

@RestController
public class AdminDashboardController {

    private final BookingRepository bookings;
    private final AmcContractRepository contracts;
    private final InvoiceRepository invoices;
    private final UserRepository users;
    private final NotificationLogRepository notificationLogs;
    private final AddressRepository addresses;
    private final EnquiryRepository enquiries;
    private final InventoryService inventory;
    private final LeaveRequestRepository leaves;
    private final AttendanceService attendance;

    public AdminDashboardController(BookingRepository bookings, AmcContractRepository contracts,
                                    InvoiceRepository invoices, UserRepository users,
                                    NotificationLogRepository notificationLogs, AddressRepository addresses,
                                    EnquiryRepository enquiries, InventoryService inventory,
                                    LeaveRequestRepository leaves, AttendanceService attendance) {
        this.bookings = bookings;
        this.contracts = contracts;
        this.invoices = invoices;
        this.users = users;
        this.notificationLogs = notificationLogs;
        this.addresses = addresses;
        this.enquiries = enquiries;
        this.inventory = inventory;
        this.leaves = leaves;
        this.attendance = attendance;
    }

    @GetMapping("/api/admin/dashboard")
    @Transactional(readOnly = true)
    public Map<String, Object> dashboard() {
        LocalDate today = Codes.today();
        LocalDate monthStart = today.withDayOfMonth(1);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("todayJobs", bookings.countByScheduledDateAndStatusIn(today, EnumSet.of(CONFIRMED, ASSIGNED, IN_PROGRESS, COMPLETED)));
        m.put("todayCompleted", bookings.countByScheduledDateAndStatusIn(today, EnumSet.of(COMPLETED)));
        m.put("inProgress", bookings.countByScheduledDateAndStatusIn(today, EnumSet.of(IN_PROGRESS)));
        m.put("unassigned", bookings.countByStatusInAndScheduledDateGreaterThanEqual(EnumSet.of(CONFIRMED), today));
        m.put("awaitingPayment", bookings.countByStatusInAndScheduledDateGreaterThanEqual(EnumSet.of(PENDING_PAYMENT), today));
        m.put("unpaidCompleted", bookings.countByStatusAndPaymentStatus(COMPLETED, PaymentStatus.PENDING));
        m.put("monthRevenue", invoices.sumTotal(monthStart, today));
        m.put("todayRevenue", invoices.sumTotal(today, today));
        m.put("activeContracts", contracts.countByStatus(AmcContract.Status.ACTIVE));
        m.put("quotedContracts", contracts.countByStatus(AmcContract.Status.QUOTED));
        m.put("newEnquiries", enquiries.countByStatus(Enquiry.Status.NEW));
        m.put("lowStockItems", inventory.lowStock().size());
        m.put("pendingLeaves", leaves.countByStatus(LeaveRequest.Status.PENDING));
        List<AttendanceService.DayRow> board = attendance.board(today);
        m.put("techniciansOnDuty", board.stream().filter(r -> r.role() == Role.TECHNICIAN && r.status().equals("ON_DUTY")).count());
        m.put("techniciansTotal", board.stream().filter(r -> r.role() == Role.TECHNICIAN).count());
        m.put("renewalsDue30", contracts.countByStatusAndEndDateBetween(AmcContract.Status.ACTIVE, today, today.plusDays(30)));

        List<Map<String, Object>> last7 = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            BigDecimal rev = invoices.sumTotal(d, d);
            last7.add(Map.of("date", d.toString(), "revenue", rev));
        }
        m.put("revenueLast7Days", last7);
        return m;
    }

    @GetMapping("/api/admin/customers")
    @Transactional(readOnly = true)
    public List<UserDto> customers(@RequestParam(required = false) String q) {
        return users.search(Role.CUSTOMER, q == null ? "" : q.trim()).stream().limit(200).map(UserDto::of).toList();
    }

    /** Used by the phone-booking form: finds an existing customer and their saved addresses. */
    @GetMapping("/api/admin/customers/lookup")
    @Transactional(readOnly = true)
    public Map<String, Object> lookup(@RequestParam String phone) {
        String normalised = AuthService.normalise(phone);
        return users.findByPhone(normalised)
                .<Map<String, Object>>map(u -> Map.of(
                        "found", true,
                        "user", UserDto.of(u),
                        "addresses", addresses.findByUserIdOrderByCreatedAtDesc(u.getId()).stream().map(AddressDto::of).toList()))
                .orElseGet(() -> Map.of("found", false));
    }

    @GetMapping("/api/admin/notifications")
    public List<NotificationLog> notifications() {
        return notificationLogs.findTop100ByOrderByCreatedAtDesc();
    }
}

package com.pestcare.booking;

import com.pestcare.booking.BookingDtos.*;
import com.pestcare.common.Codes;
import com.pestcare.config.AuthUser;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/admin/bookings")
public class AdminBookingController {

    private final BookingService service;

    public AdminBookingController(BookingService service) {
        this.service = service;
    }

    @GetMapping
    public List<BookingDto> search(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) BookingStatus status,
            @RequestParam(required = false) Long technicianId) {
        LocalDate f = from != null ? from : Codes.today();
        LocalDate t = to != null ? to : f.plusDays(7);
        return service.search(f, t, status, technicianId);
    }

    @PostMapping
    public BookingDto create(@Valid @RequestBody AdminBookingRequest req) {
        return service.adminCreate(req);
    }

    @GetMapping("/{id}")
    public BookingDto get(@PathVariable Long id) {
        return service.get(id, AuthUser.current());
    }

    @GetMapping("/{id}/technician-suggestions")
    public List<TechnicianSuggestion> suggestions(@PathVariable Long id) {
        return service.suggestTechnicians(id);
    }

    @PostMapping("/{id}/assign")
    public BookingDto assign(@PathVariable Long id, @Valid @RequestBody AssignRequest req) {
        return service.assign(id, req.technicianId());
    }

    @PostMapping("/{id}/mark-paid")
    public BookingDto markPaid(@PathVariable Long id, @Valid @RequestBody MarkPaidRequest req) {
        return service.adminMarkPaid(id, req.mode());
    }

    @PostMapping("/{id}/cancel")
    public BookingDto cancel(@PathVariable Long id) {
        return service.cancel(id, AuthUser.current());
    }

    @PostMapping("/{id}/reschedule")
    public BookingDto reschedule(@PathVariable Long id, @Valid @RequestBody RescheduleRequest req) {
        return service.reschedule(id, AuthUser.current(), req);
    }
}

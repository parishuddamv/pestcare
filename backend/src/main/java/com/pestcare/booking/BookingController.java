package com.pestcare.booking;

import com.pestcare.booking.BookingDtos.*;
import com.pestcare.common.ApiException;
import com.pestcare.config.AuthUser;
import com.pestcare.user.Role;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.concurrent.TimeUnit;

/** Customer-facing booking endpoints. Photo/signature downloads are shared with admins and technicians. */
@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingService service;

    public BookingController(BookingService service) {
        this.service = service;
    }

    @PostMapping
    public BookingDto create(@Valid @RequestBody CreateBookingRequest req) {
        return service.create(customer().id(), req);
    }

    @GetMapping
    public List<BookingDto> mine() {
        return service.mine(customer().id());
    }

    @GetMapping("/{id}")
    public BookingDto get(@PathVariable Long id) {
        return service.get(id, AuthUser.current());
    }

    @PostMapping("/{id}/cancel")
    public BookingDto cancel(@PathVariable Long id) {
        return service.cancel(id, AuthUser.current());
    }

    @PostMapping("/{id}/reschedule")
    public BookingDto reschedule(@PathVariable Long id, @Valid @RequestBody RescheduleRequest req) {
        return service.reschedule(id, AuthUser.current(), req);
    }

    @PostMapping("/{id}/rating")
    public BookingDto rate(@PathVariable Long id, @Valid @RequestBody RatingRequest req) {
        return service.rate(id, customer().id(), req);
    }

    @GetMapping("/{id}/photos/{photoId}")
    public ResponseEntity<byte[]> photo(@PathVariable Long id, @PathVariable Long photoId) {
        return image(service.photo(id, photoId, AuthUser.current()));
    }

    @GetMapping("/{id}/signature")
    public ResponseEntity<byte[]> signature(@PathVariable Long id) {
        return image(service.signature(id, AuthUser.current()));
    }

    private static ResponseEntity<byte[]> image(byte[] bytes) {
        return ResponseEntity.ok()
                .contentType(sniff(bytes))
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePrivate())
                .body(bytes);
    }

    private static MediaType sniff(byte[] b) {
        if (b.length > 3 && (b[0] & 0xFF) == 0x89 && b[1] == 'P') return MediaType.IMAGE_PNG;
        if (b.length > 2 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8) return MediaType.IMAGE_JPEG;
        return MediaType.parseMediaType("image/webp");
    }

    private static AuthUser customer() {
        AuthUser u = AuthUser.current();
        if (u.role() != Role.CUSTOMER) throw ApiException.forbidden();
        return u;
    }
}

package com.pestcare.booking;

import com.pestcare.booking.BookingDtos.BookingDto;
import com.pestcare.booking.BookingDtos.CompleteRequest;
import com.pestcare.common.Codes;
import com.pestcare.config.AuthUser;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/tech/jobs")
public class TechnicianJobController {

    private final BookingService service;

    public TechnicianJobController(BookingService service) {
        this.service = service;
    }

    @GetMapping
    public List<BookingDto> jobs(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.technicianJobs(AuthUser.current().id(), date != null ? date : Codes.today());
    }

    @GetMapping("/{id}")
    public BookingDto get(@PathVariable Long id) {
        return service.get(id, AuthUser.current());
    }

    @PostMapping("/{id}/on-the-way")
    public BookingDto onTheWay(@PathVariable Long id) {
        return service.onTheWay(id, AuthUser.current().id());
    }

    @PostMapping("/{id}/start")
    public BookingDto start(@PathVariable Long id) {
        return service.start(id, AuthUser.current().id());
    }

    @PostMapping(value = "/{id}/photos", consumes = "multipart/form-data")
    public BookingDto photo(@PathVariable Long id, @RequestParam("file") MultipartFile file,
                            @RequestParam(defaultValue = "AFTER") BookingPhoto.Kind kind) {
        return service.addPhoto(id, AuthUser.current().id(), file, kind);
    }

    @PostMapping("/{id}/complete")
    public BookingDto complete(@PathVariable Long id, @Valid @RequestBody CompleteRequest req) {
        return service.complete(id, AuthUser.current().id(), req);
    }
}

package com.pestcare.enquiry;

import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.config.AppProperties;
import com.pestcare.notification.NotificationEvent;
import com.pestcare.notification.Notifier;
import com.pestcare.user.AuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
public class EnquiryController {

    private static final int MAX_PER_PHONE_PER_HOUR = 5;

    private final EnquiryRepository enquiries;
    private final Notifier notifier;
    private final AppProperties props;

    public EnquiryController(EnquiryRepository enquiries, Notifier notifier, AppProperties props) {
        this.enquiries = enquiries;
        this.notifier = notifier;
        this.props = props;
    }

    public record EnquiryRequest(
            @NotBlank @Size(max = 120) String name,
            @NotBlank String phone,
            @Size(max = 80) String city,
            @Size(max = 60) String pestType,
            @Size(max = 500) String message,
            Enquiry.Source source,
            LocalDate preferredDate,
            /** Honeypot: hidden on the form, so only bots fill it in. */
            String website) {}

    // ---------------------------------------------------------------- public

    @PostMapping("/api/enquiries")
    @Transactional
    public Map<String, Object> create(@Valid @RequestBody EnquiryRequest req) {
        String phone = AuthService.normalise(req.phone());
        if (req.website() != null && !req.website().isBlank()) {
            return Map.of("ok", true, "reference", Codes.reference("EQ")); // silently drop bot submissions
        }
        if (enquiries.countByPhoneAndCreatedAtAfter(phone, LocalDateTime.now().minusHours(1)) >= MAX_PER_PHONE_PER_HOUR) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "We already have your request. Our team will call you shortly.");
        }
        if (req.preferredDate() != null && req.preferredDate().isBefore(Codes.today())) {
            throw ApiException.badRequest("Preferred date cannot be in the past");
        }

        Enquiry e = new Enquiry();
        e.setReference(Codes.reference("EQ"));
        e.setName(req.name().trim());
        e.setPhone(phone);
        e.setCity(blank(req.city()));
        e.setPestType(blank(req.pestType()));
        e.setMessage(blank(req.message()));
        e.setSource(req.source() == null ? Enquiry.Source.CONTACT : req.source());
        e.setPreferredDate(req.preferredDate());
        enquiries.save(e);

        notifier.send(phone, NotificationEvent.ENQUIRY_RECEIVED, e.getName(), props.company().name(), e.getReference());
        String alert = props.site().alertPhone();
        if (AppProperties.notBlank(alert)) {
            notifier.send(alert, NotificationEvent.NEW_ENQUIRY, e.getName(), phone,
                    e.getCity() == null ? "-" : e.getCity(), e.getPestType() == null ? "-" : e.getPestType());
        }
        return Map.of("ok", true, "reference", e.getReference());
    }

    // ---------------------------------------------------------------- admin

    @GetMapping("/api/admin/enquiries")
    public List<Enquiry> list(@RequestParam(required = false) Enquiry.Status status) {
        return status == null ? enquiries.findTop300ByOrderByCreatedAtDesc()
                : enquiries.findTop300ByStatusOrderByCreatedAtDesc(status);
    }

    public record EnquiryUpdate(@NotNull Enquiry.Status status, @Size(max = 1000) String adminNotes) {}

    @PutMapping("/api/admin/enquiries/{id}")
    @Transactional
    public Enquiry update(@PathVariable Long id, @Valid @RequestBody EnquiryUpdate req) {
        Enquiry e = enquiries.findById(id).orElseThrow(() -> ApiException.notFound("Enquiry"));
        e.setStatus(req.status());
        e.setAdminNotes(blank(req.adminNotes()));
        return e;
    }

    private static String blank(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}

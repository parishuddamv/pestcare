package com.pestcare.business;

import com.pestcare.amc.AmcContract;
import com.pestcare.amc.AmcService;
import com.pestcare.booking.Booking;
import com.pestcare.booking.BookingRepository;
import com.pestcare.booking.BookingService;
import com.pestcare.booking.BookingStatus;
import com.pestcare.common.ApiException;
import com.pestcare.config.AuthUser;
import com.pestcare.inventory.StockMovement;
import com.pestcare.inventory.StockMovementRepository;
import com.pestcare.storage.StorageService;
import com.pestcare.technician.TechnicianProfileRepository;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class CertificateController {

    private final BookingService bookingService;
    private final BookingRepository bookings;
    private final AmcService amcService;
    private final TechnicianProfileRepository technicians;
    private final StockMovementRepository movements;
    private final StorageService storage;
    private final CertificatePdf pdf;

    public CertificateController(BookingService bookingService, BookingRepository bookings, AmcService amcService,
                                 TechnicianProfileRepository technicians, StockMovementRepository movements,
                                 StorageService storage, CertificatePdf pdf) {
        this.bookingService = bookingService;
        this.bookings = bookings;
        this.amcService = amcService;
        this.technicians = technicians;
        this.movements = movements;
        this.storage = storage;
        this.pdf = pdf;
    }

    @GetMapping("/api/bookings/{id}/certificate.pdf")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> visit(@PathVariable Long id) {
        Booking b = bookingService.loadFor(id, AuthUser.current());
        if (b.getStatus() != BookingStatus.COMPLETED) throw ApiException.badRequest("A certificate is available after the service is completed");
        List<String> usage = movements.findByBookingId(b.getId()).stream()
                .filter(m -> m.getType() == StockMovement.Type.USAGE)
                .map(m -> m.getItem().getName() + ": " + m.getQuantity().stripTrailingZeros().toPlainString() + " " + m.getItem().getUnit())
                .toList();
        byte[] signature = null;
        if (b.getSignatureKey() != null) {
            try {
                signature = storage.load(b.getSignatureKey());
            } catch (Exception ignored) {
                // certificate without the signature image
            }
        }
        var tech = b.getTechnician() == null ? null : technicians.findByUserId(b.getTechnician().getId()).orElse(null);
        return pdfResponse(pdf.visit(b, tech, usage, signature), "certificate-" + b.getBookingNo() + ".pdf");
    }

    @GetMapping("/api/amc/{id}/certificate.pdf")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> contract(@PathVariable Long id) {
        amcService.get(id, AuthUser.current()); // access check
        AmcContract c = amcService.load(id);
        if (c.getStatus() != AmcContract.Status.ACTIVE && c.getStatus() != AmcContract.Status.EXPIRED) {
            throw ApiException.badRequest("A certificate is available once the contract is active");
        }
        return pdfResponse(pdf.contract(c, bookings.findByContractIdOrderByVisitNoAsc(c.getId())), "amc-certificate-" + c.getContractNo() + ".pdf");
    }

    private static ResponseEntity<byte[]> pdfResponse(byte[] body, String filename) {
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(filename).build().toString())
                .body(body);
    }
}

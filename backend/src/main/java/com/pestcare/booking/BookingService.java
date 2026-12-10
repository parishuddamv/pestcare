package com.pestcare.booking;

import com.pestcare.booking.BookingDtos.*;
import com.pestcare.catalog.PricingService;
import com.pestcare.catalog.ServiceItem;
import com.pestcare.catalog.ServiceItemRepository;
import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.config.AppProperties;
import com.pestcare.config.AuthUser;
import com.pestcare.invoice.Invoice;
import com.pestcare.invoice.InvoiceRepository;
import com.pestcare.invoice.InvoiceService;
import com.pestcare.notification.NotificationEvent;
import com.pestcare.notification.Notifier;
import com.pestcare.payment.Payment;
import com.pestcare.payment.PaymentRepository;
import com.pestcare.storage.StorageService;
import com.pestcare.technician.TechnicianProfile;
import com.pestcare.technician.TechnicianProfileRepository;
import com.pestcare.user.*;
import com.pestcare.user.UserDtos.AddressDto;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

import static com.pestcare.booking.BookingStatus.*;

@Service
public class BookingService {

    private static final Set<BookingStatus> ACTIVE = EnumSet.of(CONFIRMED, ASSIGNED, IN_PROGRESS);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEE, d MMM yyyy");
    private static final int MAX_DAYS_AHEAD = 60;

    private final BookingRepository bookings;
    private final BookingPhotoRepository photos;
    private final ServiceItemRepository services;
    private final AddressRepository addresses;
    private final UserRepository users;
    private final TechnicianProfileRepository technicians;
    private final PricingService pricing;
    private final InvoiceService invoiceService;
    private final InvoiceRepository invoices;
    private final PaymentRepository payments;
    private final StorageService storage;
    private final Notifier notifier;
    private final AppProperties props;
    private final AccessService access;
    private final com.pestcare.inventory.InventoryService inventory;
    private final com.pestcare.staff.AttendanceService attendance;

    public BookingService(BookingRepository bookings, BookingPhotoRepository photos, ServiceItemRepository services,
                          AddressRepository addresses, UserRepository users, TechnicianProfileRepository technicians,
                          PricingService pricing, InvoiceService invoiceService, InvoiceRepository invoices,
                          PaymentRepository payments, StorageService storage, Notifier notifier, AppProperties props,
                          AccessService access, com.pestcare.inventory.InventoryService inventory,
                          com.pestcare.staff.AttendanceService attendance) {
        this.bookings = bookings;
        this.photos = photos;
        this.services = services;
        this.addresses = addresses;
        this.users = users;
        this.technicians = technicians;
        this.pricing = pricing;
        this.invoiceService = invoiceService;
        this.invoices = invoices;
        this.payments = payments;
        this.storage = storage;
        this.notifier = notifier;
        this.props = props;
        this.access = access;
        this.inventory = inventory;
        this.attendance = attendance;
    }

    // ------------------------------------------------------------------ customer

    @Transactional
    public BookingDto create(Long customerId, CreateBookingRequest req) {
        User customer = users.findById(customerId).orElseThrow(() -> ApiException.notFound("User"));
        Address address = addresses.findById(req.addressId()).orElseThrow(() -> ApiException.notFound("Address"));
        if (!address.getUser().getId().equals(customerId)) throw ApiException.forbidden();
        if (req.paymentMode() != Booking.PaymentMode.ONLINE && req.paymentMode() != Booking.PaymentMode.CASH) {
            throw ApiException.badRequest("Choose online payment or pay after service");
        }
        Booking b = newBooking(customer, address, req.serviceId(), req.propertyType(), req.bhk(), req.areaSqft(),
                req.scheduledDate(), req.timeSlot(), req.notes());
        b.setPaymentMode(req.paymentMode());
        b.setStatus(req.paymentMode() == Booking.PaymentMode.ONLINE ? PENDING_PAYMENT : CONFIRMED);
        bookings.save(b);
        if (b.getStatus() == CONFIRMED) notifyConfirmed(b);
        return toDto(b);
    }

    @Transactional
    public BookingDto adminCreate(AdminBookingRequest req) {
        String phone = AuthService.normalise(req.customerPhone());
        User customer = users.findByPhone(phone).orElseGet(() -> {
            User u = new User();
            u.setPhone(phone);
            u.setName(req.customerName().trim());
            u.setRole(Role.CUSTOMER);
            return users.save(u);
        });
        if (customer.getRole() != Role.CUSTOMER) throw ApiException.badRequest("This number belongs to a staff account");

        Address address;
        if (req.addressId() != null) {
            address = addresses.findById(req.addressId()).orElseThrow(() -> ApiException.notFound("Address"));
            if (!address.getUser().getId().equals(customer.getId())) throw ApiException.forbidden();
        } else if (req.newAddress() != null) {
            address = addresses.save(AddressController.build(new Address(), customer, req.newAddress()));
        } else {
            throw ApiException.badRequest("Address is required");
        }
        Booking b = newBooking(customer, address, req.serviceId(), req.propertyType(), req.bhk(), req.areaSqft(),
                req.scheduledDate(), req.timeSlot(), req.notes());
        b.setPaymentMode(Booking.PaymentMode.CASH);
        b.setStatus(CONFIRMED);
        bookings.save(b);
        notifyConfirmed(b);
        return toDto(b);
    }

    private Booking newBooking(User customer, Address address, Long serviceId, com.pestcare.catalog.PropertyType type,
                               Integer bhk, Integer area, java.time.LocalDate date, String slot, String notes) {
        ServiceItem service = services.findById(serviceId).filter(ServiceItem::isActive)
                .orElseThrow(() -> ApiException.notFound("Service"));
        if (service.getCategory() == ServiceItem.Category.RESIDENTIAL && type.isCommercial()) {
            throw ApiException.badRequest(service.getName() + " is for homes. Choose a commercial service.");
        }
        if (service.getCategory() == ServiceItem.Category.COMMERCIAL && !type.isCommercial()) {
            throw ApiException.badRequest(service.getName() + " is for commercial properties.");
        }
        validateSchedule(date, slot);
        PricingService.Quote q = pricing.quote(service, bhk, area);

        Booking b = new Booking();
        b.setBookingNo(Codes.reference("BK"));
        b.setCustomer(customer);
        b.setService(service);
        b.setAddress(address);
        b.setPropertyType(type);
        b.setBhk(service.getPricingUnit() == ServiceItem.PricingUnit.PER_BHK ? bhk : null);
        b.setAreaSqft(service.getPricingUnit() == ServiceItem.PricingUnit.PER_SQFT ? area : null);
        b.setScheduledDate(date);
        b.setTimeSlot(slot);
        b.setSubtotal(q.subtotal());
        b.setGstAmount(q.gstAmount());
        b.setTotalAmount(q.total());
        b.setPaymentStatus(PaymentStatus.PENDING);
        b.setCustomerNotes(notes);
        return b;
    }

    private void validateSchedule(java.time.LocalDate date, String slot) {
        if (!TimeSlots.valid(slot)) throw ApiException.badRequest("Choose one of the available time slots");
        java.time.LocalDate today = Codes.today();
        if (date.isBefore(today)) throw ApiException.badRequest("Date cannot be in the past");
        if (date.isAfter(today.plusDays(MAX_DAYS_AHEAD))) {
            throw ApiException.badRequest("Bookings can be made up to " + MAX_DAYS_AHEAD + " days ahead");
        }
        if (date.equals(today)) {
            LocalTime slotStart = LocalTime.parse(slot.substring(0, 5));
            if (LocalTime.now(Codes.IST).plusHours(2).isAfter(slotStart)) {
                throw ApiException.badRequest("This slot is too soon. Choose a later slot or another day.");
            }
        }
    }

    @Transactional(readOnly = true)
    public List<BookingDto> mine(Long customerId) {
        return bookings.findByCustomerIdOrderByScheduledDateDescIdDesc(customerId).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public BookingDto get(Long id, AuthUser user) {
        return toDto(loadFor(id, user));
    }

    @Transactional
    public BookingDto cancel(Long id, AuthUser user) {
        Booking b = loadForChange(id, user);
        if (!user.isOffice()) {
            if (!EnumSet.of(PENDING_PAYMENT, CONFIRMED, ASSIGNED).contains(b.getStatus())) {
                throw ApiException.badRequest("This booking can no longer be cancelled");
            }
            if (b.getContract() != null) throw ApiException.badRequest("Contract visits can be rescheduled, not cancelled");
        } else if (b.getStatus() == COMPLETED) {
            throw ApiException.badRequest("Completed bookings cannot be cancelled");
        }
        b.setStatus(CANCELLED);
        // Refunds are processed from the Razorpay dashboard; this flags them for the office.
        if (b.getPaymentStatus() == PaymentStatus.PAID) b.setPaymentStatus(PaymentStatus.REFUND_PENDING);
        return toDto(b);
    }

    @Transactional
    public BookingDto reschedule(Long id, AuthUser user, RescheduleRequest req) {
        Booking b = loadForChange(id, user);
        if (!EnumSet.of(PENDING_PAYMENT, CONFIRMED, ASSIGNED).contains(b.getStatus())) {
            throw ApiException.badRequest("This booking can no longer be rescheduled");
        }
        validateSchedule(req.scheduledDate(), req.timeSlot());
        b.setScheduledDate(req.scheduledDate());
        b.setTimeSlot(req.timeSlot());
        if (b.getStatus() == ASSIGNED) {
            // The technician may not be free on the new date, so send it back for dispatch
            b.setTechnician(null);
            b.setStatus(CONFIRMED);
        }
        return toDto(b);
    }

    @Transactional
    public BookingDto rate(Long id, Long customerId, RatingRequest req) {
        Booking b = bookings.findById(id).orElseThrow(() -> ApiException.notFound("Booking"));
        if (!b.getCustomer().getId().equals(customerId)) throw ApiException.forbidden();
        if (b.getStatus() != COMPLETED) throw ApiException.badRequest("You can rate after the service is completed");
        b.setRating(req.rating());
        b.setFeedback(req.feedback());
        return toDto(b);
    }

    // ------------------------------------------------------------------ admin

    @Transactional(readOnly = true)
    public List<BookingDto> search(java.time.LocalDate from, java.time.LocalDate to, BookingStatus status, Long technicianId) {
        return bookings.adminSearch(from, to, status, technicianId).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<TechnicianSuggestion> suggestTechnicians(Long bookingId) {
        Booking b = bookings.findById(bookingId).orElseThrow(() -> ApiException.notFound("Booking"));
        Address a = b.getAddress();
        List<TechnicianSuggestion> out = new ArrayList<>();
        Set<Long> onLeave = attendance.usersOnLeave(b.getScheduledDate());
        boolean today = b.getScheduledDate().equals(Codes.today());
        for (TechnicianProfile p : technicians.findAll()) {
            User t = p.getUser();
            if (!t.isActive() || !p.isAvailable() || onLeave.contains(t.getId())) continue;
            List<Booking> sameDay = bookings.findByTechnicianIdAndScheduledDateOrderByTimeSlotAsc(t.getId(), b.getScheduledDate());
            long jobs = sameDay.stream().filter(x -> ACTIVE.contains(x.getStatus())).count();
            boolean conflict = sameDay.stream().anyMatch(x -> ACTIVE.contains(x.getStatus())
                    && x.getTimeSlot().equals(b.getTimeSlot()) && !x.getId().equals(b.getId()));
            Double km = (a.getLat() != null && a.getLng() != null && p.getBaseLat() != null && p.getBaseLng() != null)
                    ? Math.round(haversineKm(p.getBaseLat(), p.getBaseLng(), a.getLat(), a.getLng()) * 10) / 10.0
                    : null;
            out.add(new TechnicianSuggestion(t.getId(), t.getName(), t.getPhone(), km, jobs, conflict,
                    p.canDo(b.getService().getPestType()), today && attendance.onShift(t.getId())));
        }
        out.sort(Comparator.comparing(TechnicianSuggestion::slotConflict)
                .thenComparing(s -> !s.skillMatch())
                .thenComparing(s -> s.distanceKm() == null ? Double.MAX_VALUE : s.distanceKm())
                .thenComparingLong(TechnicianSuggestion::jobsThatDay));
        return out;
    }

    @Transactional
    public BookingDto assign(Long bookingId, Long technicianId) {
        Booking b = bookings.findById(bookingId).orElseThrow(() -> ApiException.notFound("Booking"));
        if (!EnumSet.of(CONFIRMED, ASSIGNED).contains(b.getStatus())) {
            throw ApiException.badRequest("Only confirmed bookings can be assigned (current: " + b.getStatus() + ")");
        }
        User tech = users.findById(technicianId).filter(u -> u.getRole() == Role.TECHNICIAN && u.isActive())
                .orElseThrow(() -> ApiException.notFound("Technician"));
        b.setTechnician(tech);
        b.setStatus(ASSIGNED);

        String when = b.getScheduledDate().format(DAY);
        String slot = TimeSlots.label(b.getTimeSlot());
        notifier.send(b.getCustomer().getPhone(), NotificationEvent.TECHNICIAN_ASSIGNED,
                b.getCustomer().getName(), tech.getName(), tech.getPhone(), b.getBookingNo(), when, slot);
        notifier.send(tech.getPhone(), NotificationEvent.JOB_ASSIGNED,
                b.getBookingNo(), b.getService().getName(), b.getAddress().getCity() + " " + b.getAddress().getPincode(),
                when, slot);
        return toDto(b);
    }

    @Transactional
    public BookingDto adminMarkPaid(Long id, Booking.PaymentMode mode) {
        Booking b = bookings.findById(id).orElseThrow(() -> ApiException.notFound("Booking"));
        if (mode == Booking.PaymentMode.ONLINE || mode == Booking.PaymentMode.CONTRACT) {
            throw ApiException.badRequest("Use CASH, UPI_DIRECT or BANK_TRANSFER");
        }
        markPaid(b, mode, null);
        return toDto(b);
    }

    /**
     * Records payment for a booking, confirms it if it was waiting for payment, issues the GST invoice and tells
     * the customer. Idempotent.
     */
    @Transactional
    public void markPaid(Booking b, Booking.PaymentMode mode, Payment onlinePayment) {
        if (b.getPaymentStatus() == PaymentStatus.PAID) return;
        if (b.getPaymentStatus() == PaymentStatus.COVERED) throw ApiException.badRequest("Covered by the annual contract");
        if (b.getStatus() == CANCELLED) throw ApiException.badRequest("Booking is cancelled");

        if (onlinePayment == null) {
            Payment p = new Payment();
            p.setBookingId(b.getId());
            p.setProvider(Payment.Provider.valueOf(mode.name()));
            p.setAmount(b.getTotalAmount());
            p.setStatus(Payment.Status.PAID);
            p.setPaidAt(LocalDateTime.now());
            payments.save(p);
        }
        b.setPaymentStatus(PaymentStatus.PAID);
        b.setPaymentMode(mode);
        if (b.getStatus() == PENDING_PAYMENT) {
            b.setStatus(CONFIRMED);
            notifyConfirmed(b);
        }
        Invoice inv = invoiceService.forBooking(b);
        notifier.send(b.getCustomer().getPhone(), NotificationEvent.PAYMENT_RECEIVED,
                b.getTotalAmount().toPlainString(), "booking " + b.getBookingNo(), inv.getInvoiceNo());
    }

    // ------------------------------------------------------------------ technician

    @Transactional(readOnly = true)
    public List<BookingDto> technicianJobs(Long techId, java.time.LocalDate date) {
        return bookings.findByTechnicianIdAndScheduledDateOrderByTimeSlotAsc(techId, date).stream()
                .filter(b -> b.getStatus() != CANCELLED).map(this::toDto).toList();
    }

    /** Technician leaves for the job: the customer gets a live tracking link. */
    @Transactional
    public BookingDto onTheWay(Long id, Long techId) {
        Booking b = loadForTech(id, techId);
        if (b.getStatus() != ASSIGNED) throw ApiException.badRequest("Only assigned jobs can be marked on the way");
        if (b.getOnTheWayAt() == null) {
            b.setOnTheWayAt(LocalDateTime.now());
            notifier.send(b.getCustomer().getPhone(), NotificationEvent.TECHNICIAN_ON_THE_WAY,
                    b.getCustomer().getName(), b.getTechnician().getName(), b.getBookingNo(),
                    props.publicBaseUrl() + "/bookings/" + b.getId());
        }
        return toDto(b);
    }

    @Transactional
    public BookingDto start(Long id, Long techId) {
        Booking b = loadForTech(id, techId);
        if (b.getStatus() != ASSIGNED) throw ApiException.badRequest("Job cannot be started (current: " + b.getStatus() + ")");
        b.setStatus(IN_PROGRESS);
        b.setStartedAt(LocalDateTime.now());
        notifier.send(b.getCustomer().getPhone(), NotificationEvent.TECHNICIAN_STARTED,
                b.getCustomer().getName(), b.getService().getName(), b.getBookingNo());
        return toDto(b);
    }

    @Transactional
    public BookingDto addPhoto(Long id, Long techId, MultipartFile file, BookingPhoto.Kind kind) {
        Booking b = loadForTech(id, techId);
        if (!EnumSet.of(ASSIGNED, IN_PROGRESS, COMPLETED).contains(b.getStatus())) {
            throw ApiException.badRequest("Photos can only be added to active jobs");
        }
        String type = file.getContentType();
        if (type == null || !(type.equals("image/jpeg") || type.equals("image/png") || type.equals("image/webp"))) {
            throw ApiException.badRequest("Upload a JPEG, PNG or WebP image");
        }
        try {
            String ext = type.substring("image/".length()).replace("jpeg", "jpg");
            String key = storage.save("bookings/" + b.getId(), ext, type, file.getBytes());
            BookingPhoto p = new BookingPhoto();
            p.setBookingId(b.getId());
            p.setStorageKey(key);
            p.setKind(kind);
            photos.save(p);
        } catch (IOException e) {
            throw ApiException.badRequest("Could not read the uploaded file");
        }
        return toDto(b);
    }

    @Transactional
    public BookingDto complete(Long id, Long techId, CompleteRequest req) {
        Booking b = loadForTech(id, techId);
        if (b.getStatus() != IN_PROGRESS) throw ApiException.badRequest("Start the job before completing it");
        b.setChemicalsUsed(req.chemicalsUsed());
        b.setTechnicianRemarks(req.remarks());
        inventory.recordUsage(techId, b.getId(), req.usage());
        if (req.signatureDataUrl() != null && req.signatureDataUrl().startsWith("data:image/png;base64,")) {
            byte[] png = Base64.getDecoder().decode(req.signatureDataUrl().substring("data:image/png;base64,".length()));
            if (png.length > 500_000) throw ApiException.badRequest("Signature image is too large");
            b.setSignatureKey(storage.save("signatures/" + b.getId(), "png", "image/png", png));
        }
        b.setStatus(COMPLETED);
        b.setCompletedAt(LocalDateTime.now());
        if (req.collectedVia() != null && b.getPaymentStatus() == PaymentStatus.PENDING) {
            if (req.collectedVia() != Booking.PaymentMode.CASH && req.collectedVia() != Booking.PaymentMode.UPI_DIRECT) {
                throw ApiException.badRequest("Collected payment must be CASH or UPI_DIRECT");
            }
            markPaid(b, req.collectedVia(), null);
        }
        notifier.send(b.getCustomer().getPhone(), NotificationEvent.JOB_COMPLETED,
                b.getCustomer().getName(), b.getService().getName(), b.getBookingNo(),
                String.valueOf(b.getService().getWarrantyDays()), props.publicBaseUrl() + "/bookings/" + b.getId());
        return toDto(b);
    }

    // ------------------------------------------------------------------ files

    @Transactional(readOnly = true)
    public byte[] photo(Long bookingId, Long photoId, AuthUser user) {
        loadFor(bookingId, user);
        BookingPhoto p = photos.findById(photoId).filter(x -> x.getBookingId().equals(bookingId))
                .orElseThrow(() -> ApiException.notFound("Photo"));
        return storage.load(p.getStorageKey());
    }

    @Transactional(readOnly = true)
    public byte[] signature(Long bookingId, AuthUser user) {
        Booking b = loadFor(bookingId, user);
        if (b.getSignatureKey() == null) throw ApiException.notFound("Signature");
        return storage.load(b.getSignatureKey());
    }

    // ------------------------------------------------------------------ helpers

    void notifyConfirmed(Booking b) {
        notifier.send(b.getCustomer().getPhone(), NotificationEvent.BOOKING_CONFIRMED,
                b.getCustomer().getName(), b.getService().getName(), b.getBookingNo(),
                b.getScheduledDate().format(DAY), TimeSlots.label(b.getTimeSlot()));
    }

    public Booking loadFor(Long id, AuthUser user) {
        Booking b = bookings.findById(id).orElseThrow(() -> ApiException.notFound("Booking"));
        boolean allowed = switch (user.role()) {
            case ADMIN, MANAGER, DISPATCHER, ACCOUNTANT -> true;
            case CUSTOMER -> b.getCustomer().getId().equals(user.id()) || access.canSeeAddress(user, b.getAddress());
            case TECHNICIAN -> b.getTechnician() != null && b.getTechnician().getId().equals(user.id());
        };
        if (!allowed) throw ApiException.notFound("Booking");
        return b;
    }

    /**
     * Cancelling or rescheduling: the customer (or their business account), or office staff with the
     * DISPATCH permission. Technicians and other office roles can view a booking but not change it.
     */
    private Booking loadForChange(Long id, AuthUser user) {
        Booking b = loadFor(id, user);
        if (user.role() == Role.TECHNICIAN || (user.isOffice() && !user.role().has(Permission.DISPATCH))) {
            throw ApiException.forbidden();
        }
        return b;
    }

    private Booking loadForTech(Long id, Long techId) {
        Booking b = bookings.findById(id).orElseThrow(() -> ApiException.notFound("Job"));
        if (b.getTechnician() == null || !b.getTechnician().getId().equals(techId)) throw ApiException.notFound("Job");
        return b;
    }

    public BookingDto toDto(Booking b) {
        User c = b.getCustomer();
        User t = b.getTechnician();
        Optional<Invoice> inv = b.getId() == null ? Optional.empty() : invoices.findByBookingId(b.getId());
        List<PhotoDto> photoDtos = b.getId() == null ? List.of() :
                photos.findByBookingIdOrderByCreatedAtAsc(b.getId()).stream()
                        .map(p -> new PhotoDto(p.getId(), p.getKind())).toList();
        return new BookingDto(
                b.getId(), b.getBookingNo(),
                b.getService().getId(), b.getService().getName(), b.getService().getPestType(),
                b.getService().getWarrantyDays(), b.getService().getDurationMinutes(),
                c.getId(), c.displayName(), c.getPhone(),
                AddressDto.of(b.getAddress()),
                t == null ? null : t.getId(), t == null ? null : t.getName(), t == null ? null : t.getPhone(),
                b.getContract() == null ? null : b.getContract().getId(),
                b.getContract() == null ? null : b.getContract().getContractNo(), b.getVisitNo(),
                b.getPropertyType(), b.getBhk(), b.getAreaSqft(),
                b.getScheduledDate(), b.getTimeSlot(),
                b.getStatus(), b.getPaymentStatus(), b.getPaymentMode(),
                b.getSubtotal(), b.getGstAmount(), b.getTotalAmount(),
                b.getCustomerNotes(), b.getChemicalsUsed(), b.getTechnicianRemarks(), b.getSignatureKey() != null,
                photoDtos, b.getRating(), b.getFeedback(),
                b.getStartedAt(), b.getCompletedAt(), b.getCreatedAt(),
                inv.map(Invoice::getId).orElse(null), inv.map(Invoice::getInvoiceNo).orElse(null),
                b.getOnTheWayAt(), b.getAddress().getSiteName());
    }

    static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double r = 6371;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double h = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 2 * r * Math.asin(Math.sqrt(h));
    }
}

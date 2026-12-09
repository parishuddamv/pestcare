package com.pestcare.amc;

import com.pestcare.amc.AmcDtos.*;
import com.pestcare.booking.*;
import com.pestcare.catalog.PricingService;
import com.pestcare.catalog.PropertyType;
import com.pestcare.catalog.ServiceItem;
import com.pestcare.catalog.ServiceItemRepository;
import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.config.AuthUser;
import com.pestcare.invoice.Invoice;
import com.pestcare.invoice.InvoiceRepository;
import com.pestcare.invoice.InvoiceService;
import com.pestcare.notification.NotificationEvent;
import com.pestcare.notification.Notifier;
import com.pestcare.payment.Payment;
import com.pestcare.payment.PaymentRepository;
import com.pestcare.user.*;
import com.pestcare.user.UserDtos.AddressDto;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class AmcService {

    private static final String DEFAULT_VISIT_SLOT = "09:00-11:00";

    private final AmcContractRepository contracts;
    private final BookingRepository bookings;
    private final ServiceItemRepository services;
    private final AddressRepository addresses;
    private final UserRepository users;
    private final PricingService pricing;
    private final InvoiceService invoiceService;
    private final InvoiceRepository invoices;
    private final PaymentRepository payments;
    private final Notifier notifier;
    private final AccessService access;

    public AmcService(AmcContractRepository contracts, BookingRepository bookings, ServiceItemRepository services,
                      AddressRepository addresses, UserRepository users, PricingService pricing,
                      InvoiceService invoiceService, InvoiceRepository invoices, PaymentRepository payments,
                      Notifier notifier, AccessService access) {
        this.contracts = contracts;
        this.bookings = bookings;
        this.services = services;
        this.addresses = addresses;
        this.users = users;
        this.pricing = pricing;
        this.invoiceService = invoiceService;
        this.invoices = invoices;
        this.payments = payments;
        this.notifier = notifier;
        this.access = access;
    }

    /** Customer asks for an AMC; we price it straight away and it can be paid online. */
    @Transactional
    public AmcDto requestQuote(Long customerId, QuoteRequest req) {
        User customer = users.findById(customerId).orElseThrow(() -> ApiException.notFound("User"));
        Address address = addresses.findById(req.addressId()).orElseThrow(() -> ApiException.notFound("Address"));
        if (!address.getUser().getId().equals(customerId)) throw ApiException.forbidden();
        AmcContract c = build(customer, address, req.serviceId(), req.propertyType(), req.bhk(), req.areaSqft(),
                req.frequency(), req.startDate(), req.businessName(), req.gstin(), null, req.notes());
        return toDto(contracts.save(c));
    }

    @Transactional
    public AmcDto adminCreate(AdminCreateRequest req) {
        String phone = AuthService.normalise(req.customerPhone());
        User customer = users.findByPhone(phone).orElseGet(() -> {
            User u = new User();
            u.setPhone(phone);
            u.setName(req.customerName().trim());
            u.setRole(Role.CUSTOMER);
            return users.save(u);
        });
        if (customer.getRole() != Role.CUSTOMER) throw ApiException.badRequest("This number belongs to a staff account");
        if (req.businessName() != null && !req.businessName().isBlank() && customer.getBusinessName() == null) {
            customer.setBusinessName(req.businessName().trim());
        }
        if (req.gstin() != null && !req.gstin().isBlank() && customer.getGstin() == null) customer.setGstin(req.gstin());

        Address address;
        if (req.addressId() != null) {
            address = addresses.findById(req.addressId()).orElseThrow(() -> ApiException.notFound("Address"));
            if (!address.getUser().getId().equals(customer.getId())) throw ApiException.forbidden();
        } else if (req.newAddress() != null) {
            address = addresses.save(AddressController.build(new Address(), customer, req.newAddress()));
        } else {
            throw ApiException.badRequest("Address is required");
        }
        AmcContract c = build(customer, address, req.serviceId(), req.propertyType(), req.bhk(), req.areaSqft(),
                req.frequency(), req.startDate(), req.businessName(), req.gstin(), req.contractValue(), req.notes());
        return toDto(contracts.save(c));
    }

    private AmcContract build(User customer, Address address, Long serviceId, PropertyType type, Integer bhk,
                              Integer area, VisitFrequency freq, LocalDate start, String businessName, String gstin,
                              BigDecimal overrideValue, String notes) {
        ServiceItem service = services.findById(serviceId).filter(ServiceItem::isActive)
                .orElseThrow(() -> ApiException.notFound("Service"));
        LocalDate today = Codes.today();
        if (start.isBefore(today) || start.isAfter(today.plusDays(90))) {
            throw ApiException.badRequest("Start date must be within the next 90 days");
        }
        PricingService.Quote q = overrideValue != null
                ? pricing.withGst(overrideValue, service.getGstRate())
                : pricing.amcQuote(service, bhk, area, freq.getVisitsPerYear());

        AmcContract c = new AmcContract();
        c.setContractNo(Codes.reference("AMC"));
        c.setCustomer(customer);
        c.setAddress(address);
        c.setService(service);
        c.setPropertyType(type);
        c.setBhk(service.getPricingUnit() == ServiceItem.PricingUnit.PER_BHK ? bhk : null);
        c.setAreaSqft(service.getPricingUnit() == ServiceItem.PricingUnit.PER_SQFT ? area : null);
        c.setFrequency(freq);
        c.setStartDate(start);
        c.setEndDate(start.plusYears(1).minusDays(1));
        c.setContractValue(q.subtotal());
        c.setGstAmount(q.gstAmount());
        c.setTotalAmount(q.total());
        c.setBusinessName(blank(businessName) ? customer.getBusinessName() : businessName.trim());
        c.setGstin(blank(gstin) ? customer.getGstin() : gstin);
        c.setNotes(notes);
        return c;
    }

    @Transactional
    public AmcDto updatePrice(Long id, BigDecimal value) {
        AmcContract c = load(id);
        if (c.getStatus() != AmcContract.Status.QUOTED) throw ApiException.badRequest("Only quoted contracts can be repriced");
        PricingService.Quote q = pricing.withGst(value, c.getService().getGstRate());
        c.setContractValue(q.subtotal());
        c.setGstAmount(q.gstAmount());
        c.setTotalAmount(q.total());
        return toDto(c);
    }

    /** Office records an offline payment (bank transfer, cheque, UPI to company account). */
    @Transactional
    public AmcDto adminActivate(Long id, Booking.PaymentMode mode) {
        if (mode == Booking.PaymentMode.ONLINE || mode == Booking.PaymentMode.CONTRACT) {
            throw ApiException.badRequest("Use BANK_TRANSFER, UPI_DIRECT or CASH");
        }
        AmcContract c = load(id);
        activate(c, mode, null);
        return toDto(c);
    }

    /**
     * Marks the contract paid and active, schedules every visit for the year, issues the GST invoice and
     * notifies the customer. Idempotent.
     */
    @Transactional
    public void activate(AmcContract c, Booking.PaymentMode mode, Payment onlinePayment) {
        if (c.getStatus() == AmcContract.Status.ACTIVE) return;
        if (c.getStatus() != AmcContract.Status.QUOTED) throw ApiException.badRequest("Contract is " + c.getStatus());

        if (onlinePayment == null) {
            Payment p = new Payment();
            p.setContractId(c.getId());
            p.setProvider(Payment.Provider.valueOf(mode.name()));
            p.setAmount(c.getTotalAmount());
            p.setStatus(Payment.Status.PAID);
            p.setPaidAt(LocalDateTime.now());
            payments.save(p);
        }
        // If payment came after the planned start, the year starts today
        LocalDate today = Codes.today();
        if (c.getStartDate().isBefore(today)) {
            c.setStartDate(today);
            c.setEndDate(today.plusYears(1).minusDays(1));
        }
        c.setStatus(AmcContract.Status.ACTIVE);
        c.setPaymentStatus(PaymentStatus.PAID);

        int visits = c.getFrequency().getVisitsPerYear();
        for (int i = 0; i < visits; i++) {
            Booking b = new Booking();
            b.setBookingNo(Codes.reference("AV"));
            b.setCustomer(c.getCustomer());
            b.setService(c.getService());
            b.setAddress(c.getAddress());
            b.setContract(c);
            b.setVisitNo(i + 1);
            b.setPropertyType(c.getPropertyType());
            b.setBhk(c.getBhk());
            b.setAreaSqft(c.getAreaSqft());
            b.setScheduledDate(c.getStartDate().plusMonths((long) i * c.getFrequency().monthsBetweenVisits()));
            b.setTimeSlot(DEFAULT_VISIT_SLOT);
            b.setStatus(BookingStatus.CONFIRMED);
            b.setPaymentStatus(PaymentStatus.COVERED);
            b.setPaymentMode(Booking.PaymentMode.CONTRACT);
            b.setSubtotal(BigDecimal.ZERO);
            b.setGstAmount(BigDecimal.ZERO);
            b.setTotalAmount(BigDecimal.ZERO);
            bookings.save(b);
        }

        Invoice inv = invoiceService.forContract(c);
        String name = c.getBusinessName() != null ? c.getBusinessName() : c.getCustomer().getName();
        notifier.send(c.getCustomer().getPhone(), NotificationEvent.AMC_ACTIVATED,
                name, c.getContractNo(), c.getStartDate().toString(), c.getEndDate().toString(), String.valueOf(visits));
        notifier.send(c.getCustomer().getPhone(), NotificationEvent.PAYMENT_RECEIVED,
                c.getTotalAmount().toPlainString(), "contract " + c.getContractNo(), inv.getInvoiceNo());
    }

    @Transactional
    public AmcDto cancel(Long id) {
        AmcContract c = load(id);
        if (c.getStatus() == AmcContract.Status.CANCELLED) return toDto(c);
        c.setStatus(AmcContract.Status.CANCELLED);
        for (Booking b : bookings.findByContractIdOrderByVisitNoAsc(c.getId())) {
            if (b.getStatus() == BookingStatus.CONFIRMED || b.getStatus() == BookingStatus.ASSIGNED) {
                b.setStatus(BookingStatus.CANCELLED);
            }
        }
        return toDto(c);
    }

    /** Creates a fresh quote that starts the day after this contract ends, at today's price. */
    @Transactional
    public AmcDto renew(Long id) {
        AmcContract old = load(id);
        if (old.getStatus() != AmcContract.Status.ACTIVE && old.getStatus() != AmcContract.Status.EXPIRED) {
            throw ApiException.badRequest("Only active or expired contracts can be renewed");
        }
        LocalDate start = old.getEndDate().plusDays(1);
        if (start.isBefore(Codes.today())) start = Codes.today();
        PricingService.Quote q = pricing.amcQuote(old.getService(), old.getBhk(), old.getAreaSqft(),
                old.getFrequency().getVisitsPerYear());
        AmcContract c = new AmcContract();
        c.setContractNo(Codes.reference("AMC"));
        c.setCustomer(old.getCustomer());
        c.setAddress(old.getAddress());
        c.setService(old.getService());
        c.setPropertyType(old.getPropertyType());
        c.setBhk(old.getBhk());
        c.setAreaSqft(old.getAreaSqft());
        c.setFrequency(old.getFrequency());
        c.setStartDate(start);
        c.setEndDate(start.plusYears(1).minusDays(1));
        c.setContractValue(q.subtotal());
        c.setGstAmount(q.gstAmount());
        c.setTotalAmount(q.total());
        c.setBusinessName(old.getBusinessName());
        c.setGstin(old.getGstin());
        c.setNotes("Renewal of " + old.getContractNo());
        return toDto(contracts.save(c));
    }

    @Transactional(readOnly = true)
    public List<AmcDto> mine(Long customerId) {
        return contracts.findByCustomerIdOrderByCreatedAtDesc(customerId).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<AmcDto> all() {
        return contracts.findAllByOrderByCreatedAtDesc().stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public AmcDto get(Long id, AuthUser user) {
        AmcContract c = load(id);
        if (!user.isOffice() && !c.getCustomer().getId().equals(user.id()) && !access.canSeeAddress(user, c.getAddress())) {
            throw ApiException.notFound("Contract");
        }
        return toDto(c);
    }

    public AmcContract load(Long id) {
        return contracts.findById(id).orElseThrow(() -> ApiException.notFound("Contract"));
    }

    public AmcDto toDto(AmcContract c) {
        List<Booking> visitBookings = c.getId() == null ? List.of() : bookings.findByContractIdOrderByVisitNoAsc(c.getId());
        List<VisitDto> visits = visitBookings.stream()
                .map(b -> new VisitDto(b.getId(), b.getBookingNo(), b.getVisitNo(), b.getScheduledDate(), b.getTimeSlot(),
                        b.getStatus(), b.getTechnician() == null ? null : b.getTechnician().getName()))
                .toList();
        long done = visitBookings.stream().filter(b -> b.getStatus() == BookingStatus.COMPLETED).count();
        Optional<Invoice> inv = c.getId() == null ? Optional.empty() : invoices.findByContractId(c.getId());
        User u = c.getCustomer();
        return new AmcDto(c.getId(), c.getContractNo(), u.getId(), u.getName(), u.getPhone(), c.getBusinessName(),
                c.getGstin(), AddressDto.of(c.getAddress()), c.getService().getId(), c.getService().getName(),
                c.getPropertyType(), c.getBhk(), c.getAreaSqft(), c.getFrequency(), c.getFrequency().getVisitsPerYear(),
                c.getStartDate(), c.getEndDate(), c.getContractValue(), c.getGstAmount(), c.getTotalAmount(),
                c.getStatus(), c.getPaymentStatus(), c.getNotes(), c.getCreatedAt(),
                inv.map(Invoice::getId).orElse(null), inv.map(Invoice::getInvoiceNo).orElse(null), done, visits);
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }
}

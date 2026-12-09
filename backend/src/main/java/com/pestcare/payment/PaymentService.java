package com.pestcare.payment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pestcare.amc.AmcContract;
import com.pestcare.amc.AmcService;
import com.pestcare.booking.Booking;
import com.pestcare.booking.BookingRepository;
import com.pestcare.booking.BookingService;
import com.pestcare.booking.BookingStatus;
import com.pestcare.booking.PaymentStatus;
import com.pestcare.common.ApiException;
import com.pestcare.config.AppProperties;
import com.pestcare.config.AuthUser;
import com.pestcare.user.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);

    private final PaymentRepository payments;
    private final BookingRepository bookings;
    private final BookingService bookingService;
    private final AmcService amcService;
    private final RazorpayClient razorpay;
    private final AppProperties props;
    private final ObjectMapper mapper;

    public PaymentService(PaymentRepository payments, BookingRepository bookings, BookingService bookingService,
                          AmcService amcService, RazorpayClient razorpay, AppProperties props, ObjectMapper mapper) {
        this.payments = payments;
        this.bookings = bookings;
        this.bookingService = bookingService;
        this.amcService = amcService;
        this.razorpay = razorpay;
        this.props = props;
        this.mapper = mapper;
    }

    public record OrderRequest(Long bookingId, Long contractId) {}

    public record OrderResponse(String orderId, long amountPaise, String currency, String keyId, boolean mock,
                                String description, String customerName, String customerPhone, String customerEmail) {}

    public record VerifyRequest(String orderId, String paymentId, String signature) {}

    @Transactional
    public OrderResponse createOrder(OrderRequest req, AuthUser user) {
        BigDecimal amount;
        String receipt;
        String description;
        User customer;
        Payment p = new Payment();

        if (req.bookingId() != null) {
            Booking b = bookings.findById(req.bookingId()).orElseThrow(() -> ApiException.notFound("Booking"));
            if (!b.getCustomer().getId().equals(user.id())) throw ApiException.notFound("Booking");
            if (b.getPaymentStatus() != PaymentStatus.PENDING || b.getStatus() == BookingStatus.CANCELLED) {
                throw ApiException.badRequest("Nothing to pay for this booking");
            }
            amount = b.getTotalAmount();
            receipt = b.getBookingNo();
            description = b.getService().getName();
            customer = b.getCustomer();
            p.setBookingId(b.getId());
        } else if (req.contractId() != null) {
            AmcContract c = amcService.load(req.contractId());
            if (!c.getCustomer().getId().equals(user.id())) throw ApiException.notFound("Contract");
            if (c.getStatus() != AmcContract.Status.QUOTED) throw ApiException.badRequest("Nothing to pay for this contract");
            amount = c.getTotalAmount();
            receipt = c.getContractNo();
            description = "Annual contract " + c.getContractNo();
            customer = c.getCustomer();
            p.setContractId(c.getId());
        } else {
            throw ApiException.badRequest("bookingId or contractId is required");
        }

        long paise = amount.movePointRight(2).longValueExact();
        String orderId;
        boolean mock;
        if (razorpay.configured()) {
            orderId = razorpay.createOrder(paise, receipt, Map.of("receipt", receipt));
            p.setProvider(Payment.Provider.RAZORPAY);
            mock = false;
        } else if (props.devMode()) {
            orderId = "mock_order_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
            p.setProvider(Payment.Provider.MOCK);
            mock = true;
        } else {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Online payments are not configured");
        }
        p.setProviderOrderId(orderId);
        p.setAmount(amount);
        payments.save(p);

        return new OrderResponse(orderId, paise, "INR", props.razorpay().keyId(), mock, description,
                customer.displayName(), customer.getPhone(), customer.getEmail());
    }

    /** Called by the browser after Razorpay Checkout succeeds. */
    @Transactional
    public Map<String, Object> verify(VerifyRequest req, AuthUser user) {
        Payment p = payments.findByProviderOrderId(req.orderId()).orElseThrow(() -> ApiException.notFound("Payment"));
        checkOwner(p, user);
        if (p.getProvider() == Payment.Provider.MOCK) {
            if (!props.devMode()) throw ApiException.badRequest("Mock payments are disabled");
        } else if (!razorpay.verifyPaymentSignature(req.orderId(), req.paymentId(), req.signature())) {
            throw ApiException.badRequest("Payment verification failed");
        }
        markPaid(p, req.paymentId() != null ? req.paymentId() : "mock_pay");
        return Map.of("paid", true, "bookingId", p.getBookingId() == null ? 0 : p.getBookingId(),
                "contractId", p.getContractId() == null ? 0 : p.getContractId());
    }

    /** Server-to-server confirmation from Razorpay; covers customers who close the tab before verify runs. */
    @Transactional
    public void webhook(String rawBody, String signature) {
        if (!razorpay.verifyWebhookSignature(rawBody, signature)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid signature");
        }
        try {
            JsonNode root = mapper.readTree(rawBody);
            String event = root.path("event").asText();
            if (!event.equals("payment.captured") && !event.equals("order.paid")) return;
            JsonNode entity = root.path("payload").path("payment").path("entity");
            String orderId = entity.path("order_id").asText(null);
            String paymentId = entity.path("id").asText(null);
            if (orderId == null) return;
            payments.findByProviderOrderId(orderId).ifPresentOrElse(
                    p -> markPaid(p, paymentId),
                    () -> log.warn("Webhook for unknown order {}", orderId));
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            log.error("Could not process Razorpay webhook", e);
            throw ApiException.badRequest("Bad payload");
        }
    }

    private void markPaid(Payment p, String providerPaymentId) {
        if (p.getStatus() == Payment.Status.PAID) return;
        p.setStatus(Payment.Status.PAID);
        p.setProviderPaymentId(providerPaymentId);
        p.setPaidAt(LocalDateTime.now());
        if (p.getBookingId() != null) {
            Booking b = bookings.findById(p.getBookingId()).orElseThrow();
            bookingService.markPaid(b, Booking.PaymentMode.ONLINE, p);
        } else if (p.getContractId() != null) {
            amcService.activate(amcService.load(p.getContractId()), Booking.PaymentMode.ONLINE, p);
        }
    }

    private void checkOwner(Payment p, AuthUser user) {
        Long ownerId = p.getBookingId() != null
                ? bookings.findById(p.getBookingId()).map(b -> b.getCustomer().getId()).orElse(null)
                : amcService.load(p.getContractId()).getCustomer().getId();
        if (!user.id().equals(ownerId)) throw ApiException.notFound("Payment");
    }
}

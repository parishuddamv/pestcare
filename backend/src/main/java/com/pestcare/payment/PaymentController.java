package com.pestcare.payment;

import com.pestcare.config.AuthUser;
import com.pestcare.payment.PaymentService.OrderRequest;
import com.pestcare.payment.PaymentService.OrderResponse;
import com.pestcare.payment.PaymentService.VerifyRequest;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService service;

    public PaymentController(PaymentService service) {
        this.service = service;
    }

    @PostMapping("/orders")
    public OrderResponse createOrder(@RequestBody OrderRequest req) {
        return service.createOrder(req, AuthUser.current());
    }

    @PostMapping("/verify")
    public Map<String, Object> verify(@RequestBody VerifyRequest req) {
        return service.verify(req, AuthUser.current());
    }

    /** Configure in Razorpay Dashboard > Webhooks with events payment.captured and order.paid. */
    @PostMapping("/webhook")
    public Map<String, Object> webhook(@RequestBody String rawBody,
                                       @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature) {
        service.webhook(rawBody, signature);
        return Map.of("ok", true);
    }
}

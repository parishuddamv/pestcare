package com.pestcare.payment;

import com.pestcare.config.AppProperties;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;

/** Minimal Razorpay Orders API client. Checkout (cards, UPI, netbanking, wallets) runs in the browser. */
@Component
public class RazorpayClient {

    private final AppProperties.Razorpay cfg;
    private final RestClient http;

    public RazorpayClient(AppProperties props) {
        this.cfg = props.razorpay();
        String basic = Base64.getEncoder().encodeToString(
                ((cfg.keyId() == null ? "" : cfg.keyId()) + ":" + (cfg.keySecret() == null ? "" : cfg.keySecret()))
                        .getBytes(StandardCharsets.UTF_8));
        this.http = RestClient.builder()
                .baseUrl("https://api.razorpay.com/v1")
                .defaultHeader("Authorization", "Basic " + basic)
                .build();
    }

    public boolean configured() {
        return cfg.configured();
    }

    /** Creates an order and returns its id (order_XXXX). Amount is in paise. */
    @SuppressWarnings("unchecked")
    public String createOrder(long amountPaise, String receipt, Map<String, String> notes) {
        Map<String, Object> res = http.post()
                .uri("/orders")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("amount", amountPaise, "currency", "INR", "receipt", receipt, "notes", notes))
                .retrieve()
                .body(Map.class);
        if (res == null || res.get("id") == null) throw new IllegalStateException("Razorpay did not return an order id");
        return (String) res.get("id");
    }

    /** Checkout callback signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
    public boolean verifyPaymentSignature(String orderId, String paymentId, String signature) {
        return matches(hmac(orderId + "|" + paymentId, cfg.keySecret()), signature);
    }

    /** Webhook signature: HMAC_SHA256(raw_body, webhook_secret). */
    public boolean verifyWebhookSignature(String rawBody, String signature) {
        if (!AppProperties.notBlank(cfg.webhookSecret())) return false;
        return matches(hmac(rawBody, cfg.webhookSecret()), signature);
    }

    static String hmac(String data, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static boolean matches(String expected, String actual) {
        return actual != null && MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8), actual.getBytes(StandardCharsets.UTF_8));
    }
}

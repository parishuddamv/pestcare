package com.pestcare.notification;

import com.pestcare.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Sends customer and technician updates. WhatsApp (Meta Cloud API) is tried first, then SMS (MSG91).
 * With neither configured, messages are only logged, which is what you want in development.
 * Calls are async so a slow provider never blocks a booking.
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private static final String GRAPH_URL = "https://graph.facebook.com/v21.0/";
    private static final String MSG91_URL = "https://control.msg91.com/api/v5/";

    private final AppProperties props;
    private final NotificationLogRepository logs;
    private final RestClient http = RestClient.create();

    public NotificationService(AppProperties props, NotificationLogRepository logs) {
        this.props = props;
        this.logs = logs;
    }

    @Async
    public void notify(String phone, NotificationEvent event, String... params) {
        if (phone == null) return;
        String text = event.render(params);
        if (props.whatsapp().configured()) {
            try {
                sendWhatsApp(phone, event.getWhatsappTemplate(), params);
                record("WHATSAPP", phone, event.name(), text, "SENT", null);
                return;
            } catch (Exception e) {
                log.warn("WhatsApp send failed for {}: {}", event, e.getMessage());
                record("WHATSAPP", phone, event.name(), text, "FAILED", e.getMessage());
            }
        }
        if (props.sms().configured() && AppProperties.notBlank(props.sms().flowTemplateId())) {
            try {
                sendSmsFlow(phone, params);
                record("SMS", phone, event.name(), text, "SENT", null);
                return;
            } catch (Exception e) {
                log.warn("SMS send failed for {}: {}", event, e.getMessage());
                record("SMS", phone, event.name(), text, "FAILED", e.getMessage());
                return;
            }
        }
        log.info("[notification] to {}: {}", phone, text);
        record("LOG", phone, event.name(), text, "SKIPPED", "No provider configured");
    }

    @Async
    public void sendOtp(String phone, String otp) {
        if (props.sms().configured() && AppProperties.notBlank(props.sms().otpTemplateId())) {
            try {
                http.post()
                        .uri(MSG91_URL + "otp?template_id={t}&mobile=91{m}&otp={o}",
                                props.sms().otpTemplateId(), phone, otp)
                        .header("authkey", props.sms().authKey())
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of())
                        .retrieve()
                        .toBodilessEntity();
                record("SMS", phone, "OTP", "OTP sent", "SENT", null);
            } catch (Exception e) {
                log.warn("OTP SMS failed: {}", e.getMessage());
                record("SMS", phone, "OTP", "OTP send failed", "FAILED", e.getMessage());
            }
        } else {
            // Never log the OTP itself outside dev mode
            log.info("[otp] to {}: {}", phone, props.devMode() ? otp : "******");
        }
    }

    private void sendWhatsApp(String phone, String template, String... params) {
        List<Map<String, String>> parameters = new ArrayList<>();
        for (String p : params) parameters.add(Map.of("type", "text", "text", p == null ? "-" : p));
        Map<String, Object> body = Map.of(
                "messaging_product", "whatsapp",
                "to", "91" + phone,
                "type", "template",
                "template", Map.of(
                        "name", template,
                        "language", Map.of("code", props.whatsapp().templateLanguage()),
                        "components", List.of(Map.of("type", "body", "parameters", parameters))));
        http.post()
                .uri(GRAPH_URL + props.whatsapp().phoneNumberId() + "/messages")
                .header("Authorization", "Bearer " + props.whatsapp().accessToken())
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .toBodilessEntity();
    }

    /** MSG91 Flow: one DLT-approved template with variables var1..varN. */
    private void sendSmsFlow(String phone, String... params) {
        Map<String, Object> recipient = new LinkedHashMap<>();
        recipient.put("mobiles", "91" + phone);
        for (int i = 0; i < params.length; i++) recipient.put("var" + (i + 1), params[i] == null ? "" : params[i]);
        http.post()
                .uri(MSG91_URL + "flow")
                .header("authkey", props.sms().authKey())
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("template_id", props.sms().flowTemplateId(), "short_url", "0",
                        "recipients", List.of(recipient)))
                .retrieve()
                .toBodilessEntity();
    }

    private void record(String channel, String to, String event, String message, String status, String error) {
        try {
            NotificationLog l = new NotificationLog();
            l.setChannel(channel);
            l.setRecipient(to);
            l.setEvent(event);
            l.setMessage(message.length() > 1000 ? message.substring(0, 1000) : message);
            l.setStatus(status);
            l.setError(error != null && error.length() > 500 ? error.substring(0, 500) : error);
            logs.save(l);
        } catch (Exception e) {
            log.warn("Could not save notification log: {}", e.getMessage());
        }
    }
}

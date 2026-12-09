package com.pestcare.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.Arrays;
import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String timezone,
        String corsOrigins,
        String publicBaseUrl,
        Jwt jwt,
        boolean devMode,
        Seed seed,
        Company company,
        Razorpay razorpay,
        Whatsapp whatsapp,
        Sms sms,
        Storage storage,
        Jobs jobs
) {
    public record Jwt(String secret, int ttlHours) {}

    public record Seed(String adminPhone, String adminPassword, String adminName) {}

    public record Company(String name, String gstin, String address, String state, String stateCode,
                          String phone, String email, String invoicePrefix, String sacCode) {}

    public record Razorpay(String keyId, String keySecret, String webhookSecret) {
        public boolean configured() {
            return notBlank(keyId) && notBlank(keySecret);
        }
    }

    public record Whatsapp(String phoneNumberId, String accessToken, String templateLanguage) {
        public boolean configured() {
            return notBlank(phoneNumberId) && notBlank(accessToken);
        }
    }

    public record Sms(String authKey, String otpTemplateId, String flowTemplateId) {
        public boolean configured() {
            return notBlank(authKey);
        }
    }

    public record Storage(String provider, String localDir, String gcsBucket) {}

    /** token protects the endpoint Cloud Scheduler calls; inProcess runs the daily job with @Scheduled instead. */
    public record Jobs(String token, boolean inProcess) {}

    public List<String> corsOriginList() {
        return Arrays.stream(corsOrigins.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    /** Blank values and the "unset" placeholder used by deploy/gcp-setup.sh both count as not configured. */
    public static boolean notBlank(String s) {
        return s != null && !s.isBlank() && !s.trim().equalsIgnoreCase("unset");
    }
}

package com.pestcare;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** End-to-end: customer books and pays, admin dispatches, technician completes, invoice is issued; plus AMC. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BookingFlowTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private final String tomorrow = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(1).toString();

    @Test
    void residentialBookingFromPaymentToCompletion() throws Exception {
        String customer = customerToken("9876543210", "Asha");
        long serviceId = serviceIdByCode("COCKROACH-RES");
        long addressId = createAddress(customer, "Karnataka");

        JsonNode booking = call(post("/api/bookings"), customer, Map.of(
                "serviceId", serviceId, "addressId", addressId, "propertyType", "APARTMENT", "bhk", 2,
                "scheduledDate", tomorrow, "timeSlot", "11:00-13:00", "paymentMode", "ONLINE"), 200);
        assertThat(booking.get("status").asText()).isEqualTo("PENDING_PAYMENT");
        assertThat(booking.get("totalAmount").decimalValue()).isEqualByComparingTo("1532.82"); // (999+300) * 1.18
        long bookingId = booking.get("id").asLong();

        JsonNode order = call(post("/api/payments/orders"), customer, Map.of("bookingId", bookingId), 200);
        assertThat(order.get("mock").asBoolean()).isTrue();
        assertThat(order.get("amountPaise").asLong()).isEqualTo(153282);
        call(post("/api/payments/verify"), customer, Map.of("orderId", order.get("orderId").asText(),
                "paymentId", "pay_test", "signature", "mock"), 200);

        booking = call(get("/api/bookings/" + bookingId), customer, null, 200);
        assertThat(booking.get("status").asText()).isEqualTo("CONFIRMED");
        assertThat(booking.get("paymentStatus").asText()).isEqualTo("PAID");
        long invoiceId = booking.get("invoiceId").asLong();
        assertThat(booking.get("invoiceNo").asText()).startsWith("PC/");

        mvc.perform(get("/api/invoices/" + invoiceId + "/pdf").header("Authorization", "Bearer " + customer))
                .andExpect(status().isOk());

        // Admin creates a technician and assigns the job
        String admin = login("9999999999", "Admin@123");
        JsonNode tech = call(post("/api/admin/technicians"), admin, Map.of(
                "name", "Ravi", "phone", "9123456780", "password", "tech123", "skills", "COCKROACH,TERMITE"), 200);
        JsonNode suggestions = call(get("/api/admin/bookings/" + bookingId + "/technician-suggestions"), admin, null, 200);
        boolean suggested = false;
        for (JsonNode s : suggestions) if (s.get("technicianId").asLong() == tech.get("userId").asLong()) suggested = true;
        assertThat(suggested).isTrue();
        call(post("/api/admin/bookings/" + bookingId + "/assign"), admin,
                Map.of("technicianId", tech.get("userId").asLong()), 200);

        // Technician starts and completes it
        String techToken = login("9123456780", "tech123");
        JsonNode jobs = call(get("/api/tech/jobs?date=" + tomorrow), techToken, null, 200);
        assertThat(jobs).hasSize(1);
        call(post("/api/tech/jobs/" + bookingId + "/start"), techToken, null, 200);
        JsonNode done = call(post("/api/tech/jobs/" + bookingId + "/complete"), techToken, Map.of(
                "chemicalsUsed", "Gel bait", "remarks", "Kitchen and 2 bathrooms",
                "signatureDataUrl", "data:image/png;base64,iVBORw0KGgo="), 200);
        assertThat(done.get("status").asText()).isEqualTo("COMPLETED");
        assertThat(done.get("hasSignature").asBoolean()).isTrue();

        call(post("/api/bookings/" + bookingId + "/rating"), customer, Map.of("rating", 5, "feedback", "Great"), 200);

        // The rating shows on the public website with a shortened name
        JsonNode reviews = call(get("/api/catalog/reviews"), null, null, 200);
        assertThat(reviews.get("reviewCount").asLong()).isGreaterThanOrEqualTo(1);
        assertThat(reviews.get("reviews").toString()).contains("Great").contains("Asha");

        // Other customers cannot see it
        String other = customerToken("9876500000", "Other");
        call(get("/api/bookings/" + bookingId), other, null, 404);
        call(get("/api/admin/dashboard"), customer, null, 403);
        JsonNode dash = call(get("/api/admin/dashboard"), admin, null, 200);
        assertThat(dash.get("monthRevenue").decimalValue()).isGreaterThan(java.math.BigDecimal.ZERO);
    }

    @Test
    void cashBookingIsConfirmedAndPaidOnSite() throws Exception {
        String customer = customerToken("9876543211", "Kiran");
        long addressId = createAddress(customer, "Maharashtra");
        JsonNode b = call(post("/api/bookings"), customer, Map.of(
                "serviceId", serviceIdByCode("RODENT-RES"), "addressId", addressId, "propertyType", "VILLA",
                "scheduledDate", tomorrow, "timeSlot", "14:00-16:00", "paymentMode", "CASH"), 200);
        assertThat(b.get("status").asText()).isEqualTo("CONFIRMED");

        String admin = login("9999999999", "Admin@123");
        JsonNode paid = call(post("/api/admin/bookings/" + b.get("id").asLong() + "/mark-paid"), admin,
                Map.of("mode", "CASH"), 200);
        assertThat(paid.get("paymentStatus").asText()).isEqualTo("PAID");
        assertThat(paid.get("invoiceNo").isNull()).isFalse();
    }

    @Test
    void residentialServiceCannotBeBookedForCommercialProperty() throws Exception {
        String customer = customerToken("9876543212", "Meena");
        long addressId = createAddress(customer, "Karnataka");
        call(post("/api/bookings"), customer, Map.of(
                "serviceId", serviceIdByCode("TERMITE-RES"), "addressId", addressId, "propertyType", "RESTAURANT",
                "bhk", 1, "scheduledDate", tomorrow, "timeSlot", "09:00-11:00", "paymentMode", "CASH"), 400);
    }

    @Test
    void amcPaymentActivatesContractAndSchedulesVisits() throws Exception {
        String customer = customerToken("9876543213", "Hotel Owner");
        long addressId = createAddress(customer, "Karnataka");
        JsonNode amc = call(post("/api/amc"), customer, Map.of(
                "serviceId", serviceIdByCode("FOOD-COM"), "addressId", addressId, "propertyType", "RESTAURANT",
                "areaSqft", 2000, "frequency", "QUARTERLY", "startDate", tomorrow,
                "businessName", "Spice Garden", "gstin", "29AABCS1234D1Z5"), 200);
        assertThat(amc.get("status").asText()).isEqualTo("QUOTED");
        // 2000 sqft x Rs 2 = 4000/visit x 4 = 16000, less 15% = 13600
        assertThat(amc.get("contractValue").decimalValue()).isEqualByComparingTo("13600");

        JsonNode order = call(post("/api/payments/orders"), customer, Map.of("contractId", amc.get("id").asLong()), 200);
        call(post("/api/payments/verify"), customer, Map.of("orderId", order.get("orderId").asText(),
                "paymentId", "pay_amc", "signature", "mock"), 200);

        JsonNode active = call(get("/api/amc/" + amc.get("id").asLong()), customer, null, 200);
        assertThat(active.get("status").asText()).isEqualTo("ACTIVE");
        assertThat(active.get("visits")).hasSize(4);
        assertThat(active.get("invoiceNo").asText()).startsWith("PC/");

        mvc.perform(post("/api/internal/jobs/daily").header("X-Job-Token", "test-job-token"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/internal/jobs/daily").header("X-Job-Token", "wrong"))
                .andExpect(status().isUnauthorized());
    }

    // ---------------------------------------------------------------- helpers

    private String customerToken(String phone, String name) throws Exception {
        JsonNode otp = call(post("/api/auth/otp/request"), null, Map.of("phone", phone), 200);
        JsonNode auth = call(post("/api/auth/otp/verify"), null,
                Map.of("phone", phone, "otp", otp.get("devOtp").asText(), "name", name), 200);
        return auth.get("token").asText();
    }

    private String login(String phone, String password) throws Exception {
        return call(post("/api/auth/login"), null, Map.of("phone", phone, "password", password), 200)
                .get("token").asText();
    }

    private long createAddress(String token, String state) throws Exception {
        return call(post("/api/addresses"), token, Map.of("line1", "Flat 4B, Green Residency", "city", "Bengaluru",
                "state", state, "pincode", "560034", "lat", 12.93, "lng", 77.62), 200).get("id").asLong();
    }

    private long serviceIdByCode(String code) throws Exception {
        for (JsonNode s : call(get("/api/catalog/services"), null, null, 200)) {
            if (s.get("code").asText().equals(code)) return s.get("id").asLong();
        }
        throw new IllegalStateException("No service " + code);
    }

    private JsonNode call(MockHttpServletRequestBuilder req, String token, Object body, int expected) throws Exception {
        if (token != null) req.header("Authorization", "Bearer " + token);
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        String res = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
        return res.isEmpty() ? json.nullNode() : json.readTree(res);
    }
}

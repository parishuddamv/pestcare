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
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Staff roles, attendance and leave, inventory, payouts, business portal, certificates and blog. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class StaffBusinessTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private final LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));
    private final String tomorrow = today.plusDays(1).toString();

    @Test
    void officeRolesOnlySeeTheirScreens() throws Exception {
        String admin = login("9999999999", "Admin@123");
        call(post("/api/admin/staff"), admin, Map.of("name", "Divya", "phone", "9800000001", "role", "DISPATCHER",
                "password", "dispatch123"), 200);
        call(post("/api/admin/staff"), admin, Map.of("name", "Suresh", "phone", "9800000002", "role", "ACCOUNTANT",
                "password", "accounts123", "monthlySalary", 25000), 200);

        String dispatcher = login("9800000001", "dispatch123");
        call(get("/api/admin/bookings"), dispatcher, null, 200);
        call(get("/api/admin/dashboard"), dispatcher, null, 200);
        call(get("/api/admin/expenses"), dispatcher, null, 403);
        call(get("/api/admin/staff"), dispatcher, null, 403);
        JsonNode me = call(get("/api/auth/me"), dispatcher, null, 200);
        assertThat(me.get("permissions").toString()).contains("DISPATCH").doesNotContain("FINANCE");

        String accountant = login("9800000002", "accounts123");
        call(get("/api/admin/reports/pnl"), accountant, null, 200);
        call(get("/api/admin/reports/monthly"), accountant, null, 200);
        call(get("/api/admin/bookings"), accountant, null, 403);

        // Office staff use attendance too
        call(post("/api/staff/me/check-in"), accountant, Map.of(), 200);
        call(post("/api/staff/me/check-in"), accountant, Map.of(), 400);
    }

    @Test
    void technicianAttendanceLeaveStockAndPayout() throws Exception {
        String admin = login("9999999999", "Admin@123");
        JsonNode tech = call(post("/api/admin/technicians"), admin, Map.of("name", "Manju", "phone", "9800000010",
                "password", "tech123"), 200);
        long techId = tech.get("userId").asLong();
        call(put("/api/admin/staff/" + techId), admin, Map.of("name", "Manju", "monthlySalary", 15000, "incentivePerJob", 100), 200);
        String t = login("9800000010", "tech123");

        // Location is only accepted on shift
        call(post("/api/staff/me/location"), t, Map.of("lat", 12.97, "lng", 77.59), 400);
        call(post("/api/staff/me/check-in"), t, Map.of("lat", 12.97, "lng", 77.59), 200);
        call(post("/api/staff/me/location"), t, Map.of("lat", 12.97, "lng", 77.59), 200);
        JsonNode live = call(get("/api/admin/tracking"), admin, null, 200);
        assertThat(live.get("technicians").toString()).contains("Manju").contains("ON_DUTY");

        // Leave for next week, approved by the office, shows on that day's board
        String leaveDay = today.plusDays(7).toString();
        JsonNode leave = call(post("/api/staff/me/leaves"), t, Map.of("fromDate", leaveDay, "toDate", leaveDay,
                "type", "CASUAL", "reason", "Family function"), 200);
        call(post("/api/staff/me/leaves"), t, Map.of("fromDate", leaveDay, "toDate", leaveDay, "type", "SICK"), 409);
        call(post("/api/admin/leaves/" + leave.get("id").asLong() + "/approve"), admin, Map.of("note", "OK"), 200);
        JsonNode board = call(get("/api/admin/attendance?date=" + leaveDay), admin, null, 200);
        assertThat(find(board, "userId", techId).get("status").asText()).isEqualTo("ON_LEAVE");

        // Stock: purchase -> issue -> usage on a job
        JsonNode items = call(get("/api/admin/inventory/items"), admin, null, 200);
        long gel = 0;
        for (JsonNode i : items) if (i.get("name").asText().startsWith("Cockroach gel")) gel = i.get("id").asLong();
        call(post("/api/admin/inventory/movements"), admin, Map.of("itemId", gel, "type", "PURCHASE", "quantity", 1000,
                "unitCost", 4.5, "vendor", "Agro Supplies"), 200);
        call(post("/api/admin/inventory/movements"), admin, Map.of("itemId", gel, "type", "ISSUE", "quantity", 5000,
                "technicianId", techId), 400);
        call(post("/api/admin/inventory/movements"), admin, Map.of("itemId", gel, "type", "ISSUE", "quantity", 200,
                "technicianId", techId), 200);
        JsonNode stock = call(get("/api/staff/me/stock"), t, null, 200);
        assertThat(stock.get(0).get("quantity").decimalValue()).isEqualByComparingTo("200");
        JsonNode expenses = call(get("/api/admin/expenses"), admin, null, 200);
        assertThat(expenses.toString()).contains("CHEMICALS").contains("4500");

        long bookingId = assignedJob(admin, techId, "9800000011");
        call(post("/api/tech/jobs/" + bookingId + "/on-the-way"), t, null, 200);
        call(post("/api/tech/jobs/" + bookingId + "/start"), t, null, 200);
        call(post("/api/tech/jobs/" + bookingId + "/complete"), t, Map.of("chemicalsUsed", "Gel",
                "usage", List.of(Map.of("itemId", gel, "quantity", 500))), 400);
        call(post("/api/tech/jobs/" + bookingId + "/complete"), t, Map.of("chemicalsUsed", "Gel",
                "usage", List.of(Map.of("itemId", gel, "quantity", 50)), "collectedVia", "CASH"), 200);
        stock = call(get("/api/staff/me/stock"), t, null, 200);
        assertThat(stock.get(0).get("quantity").decimalValue()).isEqualByComparingTo("150");

        // Monthly payout: salary + 1 job x 100 incentive, booked as a salary expense
        String month = YearMonth.now(ZoneId.of("Asia/Kolkata")).toString();
        JsonNode pay = call(get("/api/admin/payouts?month=" + month), admin, null, 200);
        JsonNode row = find(pay, "userId", techId);
        assertThat(row.get("performance").get("jobsCompleted").asInt()).isGreaterThanOrEqualTo(1);
        assertThat(row.get("netAmount").decimalValue()).isGreaterThanOrEqualTo(new java.math.BigDecimal("15100"));
        Map<String, Object> payReq = new HashMap<>(Map.of("userId", techId, "month", month, "paymentMode", "BANK_TRANSFER"));
        call(post("/api/admin/payouts/pay"), admin, payReq, 200);
        call(post("/api/admin/payouts/pay"), admin, payReq, 409);
        assertThat(call(get("/api/admin/expenses"), admin, null, 200).toString()).contains("SALARY");

        JsonNode pnl = call(get("/api/admin/reports/pnl"), admin, null, 200);
        assertThat(pnl.has("profit")).isTrue();
    }

    @Test
    void businessPortalSitesMembersAndCertificates() throws Exception {
        String owner = customer("9800000020", "Ramesh");
        call(get("/api/portal/account"), owner, null, 200);
        JsonNode acc = call(post("/api/portal/account"), owner, Map.of("name", "Spice Route Restaurants",
                "gstin", "29AABCS1234D1Z5", "billingAddress", "Indiranagar, Bengaluru"), 200);
        assertThat(acc.get("owner").asBoolean()).isTrue();

        JsonNode site = call(post("/api/portal/sites"), owner, Map.of("siteName", "Koramangala outlet",
                "address", Map.of("line1", "80 Feet Road", "line2", "Koramangala", "city", "Bengaluru",
                        "state", "Karnataka", "pincode", "560034")), 200);
        assertThat(site.get("siteName").asText()).isEqualTo("Koramangala outlet");

        call(post("/api/portal/members"), owner, Map.of("name", "Kavya", "phone", "9800000021"), 200);
        String member = customer("9800000021", "Kavya");
        call(post("/api/portal/members"), member, Map.of("name", "X", "phone", "9800000022"), 403); // only the owner adds people

        // Office completes a visit at the site; the colleague can see it and download the certificate
        String admin = login("9999999999", "Admin@123");
        JsonNode tech = call(post("/api/admin/technicians"), admin, Map.of("name", "Prakash", "phone", "9800000023",
                "password", "tech123"), 200);
        JsonNode booking = call(post("/api/admin/bookings"), admin, Map.of("customerPhone", "9800000020", "customerName", "Ramesh",
                "addressId", site.get("id").asLong(), "serviceId", serviceId("RODENT-RES"), "propertyType", "RESTAURANT",
                "scheduledDate", tomorrow, "timeSlot", "09:00-11:00"), 200);
        long id = booking.get("id").asLong();
        call(post("/api/admin/bookings/" + id + "/assign"), admin, Map.of("technicianId", tech.get("userId").asLong()), 200);
        String t = login("9800000023", "tech123");
        call(post("/api/tech/jobs/" + id + "/start"), t, null, 200);
        call(post("/api/tech/jobs/" + id + "/complete"), t, Map.of("chemicalsUsed", "Bait stations x 4"), 200);

        JsonNode view = call(get("/api/portal/account"), member, null, 200);
        assertThat(view.get("recentVisits").toString()).contains(booking.get("bookingNo").asText());
        call(get("/api/bookings/" + id), member, null, 200);
        mvc.perform(get("/api/bookings/" + id + "/certificate.pdf").header("Authorization", "Bearer " + member))
                .andExpect(status().isOk());

        String outsider = customer("9800000024", "Other");
        call(get("/api/bookings/" + id), outsider, null, 404);

        JsonNode clients = call(get("/api/admin/clients"), admin, null, 200);
        assertThat(clients.toString()).contains("Spice Route Restaurants");
    }

    @Test
    void blogPublishingAndServicePageSections() throws Exception {
        JsonNode list = call(get("/api/blog"), null, null, 200);
        assertThat(list.size()).isGreaterThanOrEqualTo(4);
        call(get("/api/blog/" + list.get(0).get("slug").asText()), null, null, 200);

        String admin = login("9999999999", "Admin@123");
        JsonNode draft = call(post("/api/admin/blog"), admin, Map.of("title", "Keep Ants Out of Your Kitchen",
                "content", "## Ants\n\nWipe counters daily.", "category", "GENERAL", "status", "DRAFT"), 200);
        call(get("/api/blog/keep-ants-out-of-your-kitchen"), null, null, 404);
        call(put("/api/admin/blog/" + draft.get("id").asLong()), admin, Map.of("title", "Keep Ants Out of Your Kitchen",
                "content", "## Ants\n\nWipe counters daily.", "category", "GENERAL", "status", "PUBLISHED"), 200);
        call(get("/api/blog/keep-ants-out-of-your-kitchen"), null, null, 200);

        JsonNode mosquito = call(get("/api/catalog/services/slug/mosquito-control"), null, null, 200);
        assertThat(mosquito.get("tips").asText()).contains("Standing Water");
        assertThat(mosquito.get("processSteps").asText().split("\n")).hasSize(5);
        call(get("/api/catalog/services/slug/vehicle-pest-control"), null, null, 200);
    }

    // ---------------------------------------------------------------- helpers

    private long assignedJob(String admin, long techId, String customerPhone) throws Exception {
        JsonNode b = call(post("/api/admin/bookings"), admin, Map.of("customerPhone", customerPhone, "customerName", "Test Customer",
                "newAddress", Map.of("line1", "12 Main Road", "line2", "HSR Layout", "city", "Bengaluru", "state", "Karnataka",
                        "pincode", "560102"),
                "serviceId", serviceId("COCKROACH-RES"), "propertyType", "APARTMENT", "bhk", 2,
                "scheduledDate", tomorrow, "timeSlot", "11:00-13:00"), 200);
        call(post("/api/admin/bookings/" + b.get("id").asLong() + "/assign"), admin, Map.of("technicianId", techId), 200);
        return b.get("id").asLong();
    }

    private JsonNode find(JsonNode arr, String field, long value) {
        for (JsonNode n : arr) if (n.get(field).asLong() == value) return n;
        throw new AssertionError("No row with " + field + "=" + value);
    }

    private long serviceId(String code) throws Exception {
        for (JsonNode s : call(get("/api/catalog/services"), null, null, 200)) {
            if (s.get("code").asText().equals(code)) return s.get("id").asLong();
        }
        throw new IllegalStateException("No service " + code);
    }

    private String customer(String phone, String name) throws Exception {
        JsonNode otp = call(post("/api/auth/otp/request"), null, Map.of("phone", phone), 200);
        return call(post("/api/auth/otp/verify"), null, Map.of("phone", phone, "otp", otp.get("devOtp").asText(), "name", name), 200)
                .get("token").asText();
    }

    private String login(String phone, String password) throws Exception {
        return call(post("/api/auth/login"), null, Map.of("phone", phone, "password", password), 200).get("token").asText();
    }

    private JsonNode call(MockHttpServletRequestBuilder req, String token, Object body, int expected) throws Exception {
        if (token != null) req.header("Authorization", "Bearer " + token);
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        String res = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
        return res.isEmpty() ? json.nullNode() : json.readTree(res);
    }
}

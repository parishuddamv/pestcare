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

/** Role-based access: who can sign in how, and who can change what. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AccessControlTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private final String tomorrow = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(1).toString();
    private final String dayAfter = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(2).toString();

    @Test
    void staffNumbersCannotUseCustomerOtpLogin() throws Exception {
        JsonNode res = call(post("/api/auth/otp/request"), null, Map.of("phone", "9999999999"), 403);
        assertThat(res.get("message").asText()).contains("staff account");
        // Customers still can
        call(post("/api/auth/otp/request"), null, Map.of("phone", "9811100001"), 200);
    }

    @Test
    void deactivationAndRoleChangesApplyImmediately() throws Exception {
        String admin = login("9999999999", "Admin@123");
        JsonNode acc = call(post("/api/admin/staff"), admin, Map.of("name", "Kiran", "phone", "9811100010",
                "role", "ACCOUNTANT", "password", "accounts123"), 200);
        long id = acc.get("id").asLong();
        String token = login("9811100010", "accounts123");
        call(get("/api/admin/expenses"), token, null, 200);
        call(get("/api/admin/bookings"), token, null, 403);

        // Promote to dispatcher: the same token now follows the new role
        call(put("/api/admin/staff/" + id), admin, Map.of("name", "Kiran", "role", "DISPATCHER"), 200);
        call(get("/api/admin/bookings"), token, null, 200);
        call(get("/api/admin/expenses"), token, null, 403);
        assertThat(call(get("/api/auth/me"), token, null, 200).get("role").asText()).isEqualTo("DISPATCHER");

        // Deactivate: the token stops working at once
        call(put("/api/admin/staff/" + id), admin, Map.of("name", "Kiran", "active", false), 200);
        call(get("/api/admin/bookings"), token, null, 401);
        call(get("/api/auth/me"), token, null, 401);
    }

    @Test
    void onlyOwnersAndDispatchCanCancelOrReschedule() throws Exception {
        String admin = login("9999999999", "Admin@123");
        call(post("/api/admin/staff"), admin, Map.of("name", "Meena", "phone", "9811100020", "role", "ACCOUNTANT",
                "password", "accounts123"), 200);
        call(post("/api/admin/staff"), admin, Map.of("name", "Arun", "phone", "9811100021", "role", "DISPATCHER",
                "password", "dispatch123"), 200);
        JsonNode tech = call(post("/api/admin/technicians"), admin, Map.of("name", "Gopal", "phone", "9811100022",
                "password", "tech123"), 200);
        String accountant = login("9811100020", "accounts123");
        String dispatcher = login("9811100021", "dispatch123");
        String technician = login("9811100022", "tech123");
        String owner = customer("9811100023", "Owner");
        String stranger = customer("9811100024", "Stranger");

        long bookingId = adminBooking(admin, "9811100023");
        call(post("/api/admin/bookings/" + bookingId + "/assign"), admin, Map.of("technicianId", tech.get("userId").asLong()), 200);
        Map<String, Object> newSlot = Map.of("scheduledDate", dayAfter, "timeSlot", "11:00-13:00");

        // Can view, cannot change
        call(get("/api/bookings/" + bookingId), technician, null, 200);
        call(post("/api/bookings/" + bookingId + "/cancel"), technician, null, 403);
        call(post("/api/bookings/" + bookingId + "/reschedule"), technician, newSlot, 403);
        call(get("/api/bookings/" + bookingId), accountant, null, 200);
        call(post("/api/bookings/" + bookingId + "/cancel"), accountant, null, 403);
        call(post("/api/bookings/" + bookingId + "/reschedule"), accountant, newSlot, 403);
        // Other customers cannot even see it
        call(post("/api/bookings/" + bookingId + "/cancel"), stranger, null, 404);

        // Dispatch and the customer can
        call(post("/api/bookings/" + bookingId + "/reschedule"), dispatcher, newSlot, 200);
        JsonNode cancelled = call(post("/api/bookings/" + bookingId + "/cancel"), owner, null, 200);
        assertThat(cancelled.get("status").asText()).isEqualTo("CANCELLED");
    }

    @Test
    void customersAndTechniciansStayOutOfOfficeScreens() throws Exception {
        String admin = login("9999999999", "Admin@123");
        call(post("/api/admin/technicians"), admin, Map.of("name", "Prakash", "phone", "9811100030", "password", "tech123"), 200);
        String technician = login("9811100030", "tech123");
        String cust = customer("9811100031", "Lakshmi");
        for (String path : new String[]{"/api/admin/dashboard", "/api/admin/bookings", "/api/admin/expenses", "/api/admin/staff"}) {
            call(get(path), cust, null, 403);
            call(get(path), technician, null, 403);
        }
        call(get("/api/tech/jobs"), cust, null, 403);
        call(get("/api/portal/account"), technician, null, 403);
        call(get("/api/admin/dashboard"), null, null, 401);
    }

    // ---------- helpers ----------

    private long adminBooking(String admin, String customerPhone) throws Exception {
        JsonNode b = call(post("/api/admin/bookings"), admin, Map.of("customerPhone", customerPhone, "customerName", "Owner",
                "newAddress", Map.of("line1", "4 Park Street", "line2", "Indiranagar", "city", "Bengaluru", "state", "Karnataka",
                        "pincode", "560038"),
                "serviceId", serviceId("COCKROACH-RES"), "propertyType", "APARTMENT", "bhk", 2,
                "scheduledDate", tomorrow, "timeSlot", "11:00-13:00"), 200);
        return b.get("id").asLong();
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

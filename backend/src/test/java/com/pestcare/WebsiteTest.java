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

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Public website endpoints: service pages, enquiries, reviews, site config. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class WebsiteTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    @Test
    void servicePageContentIsAvailableBySlug() throws Exception {
        JsonNode s = call(get("/api/catalog/services/slug/cockroach-control"), null, null, 200);
        assertThat(s.get("name").asText()).isEqualTo("Cockroach Control");
        assertThat(s.get("signs").asText()).contains("Droppings");
        assertThat(s.get("inclusions").asText()).contains("follow-up");
        call(get("/api/catalog/services/slug/does-not-exist"), null, null, 404);
    }

    @Test
    void contactEnquiryIsSavedAndVisibleToAdmin() throws Exception {
        JsonNode res = call(post("/api/enquiries"), null, Map.of(
                "name", "Lakshmi", "phone", "+91 98450 11111", "city", "Chennai",
                "pestType", "Termite", "message", "Mud tubes near the door", "source", "CONTACT"), 200);
        assertThat(res.get("reference").asText()).startsWith("EQ");

        String admin = call(post("/api/auth/login"), null, Map.of("phone", "9999999999", "password", "Admin@123"), 200)
                .get("token").asText();
        JsonNode list = call(get("/api/admin/enquiries?status=NEW"), admin, null, 200);
        JsonNode mine = null;
        for (JsonNode e : list) if (e.get("phone").asText().equals("9845011111")) mine = e;
        assertThat(mine).isNotNull();
        assertThat(mine.get("city").asText()).isEqualTo("Chennai");

        JsonNode updated = call(put("/api/admin/enquiries/" + mine.get("id").asLong()), admin,
                Map.of("status", "CONTACTED", "adminNotes", "Inspection fixed for Saturday"), 200);
        assertThat(updated.get("status").asText()).isEqualTo("CONTACTED");

        // Customers cannot read the leads inbox
        call(get("/api/admin/enquiries"), null, null, 401);
    }

    @Test
    void inspectionRequestNeedsValidPhoneAndIsRateLimited() throws Exception {
        call(post("/api/enquiries"), null, Map.of("name", "X", "phone", "12345", "source", "INSPECTION"), 400);
        for (int i = 0; i < 5; i++) {
            call(post("/api/enquiries"), null, Map.of("name", "Ravi", "phone", "9845022222", "source", "INSPECTION"), 200);
        }
        call(post("/api/enquiries"), null, Map.of("name", "Ravi", "phone", "9845022222", "source", "INSPECTION"), 429);
    }

    @Test
    void honeypotSubmissionsAreDropped() throws Exception {
        JsonNode res = call(post("/api/enquiries"), null,
                Map.of("name", "Bot", "phone", "9845033333", "website", "http://spam.example"), 200);
        assertThat(res.get("ok").asBoolean()).isTrue();
    }

    @Test
    void reviewsAndSiteConfigArePublic() throws Exception {
        JsonNode r = call(get("/api/catalog/reviews"), null, null, 200);
        assertThat(r.has("averageRating")).isTrue();
        assertThat(r.get("reviews").isArray()).isTrue();

        JsonNode cfg = call(get("/api/config"), null, null, 200);
        assertThat(cfg.get("cities").size()).isGreaterThan(0);
        assertThat(cfg.get("certifications").size()).isZero(); // nothing claimed until configured
    }

    private JsonNode call(MockHttpServletRequestBuilder req, String token, Object body, int expected) throws Exception {
        if (token != null) req.header("Authorization", "Bearer " + token);
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        String res = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
        return res.isEmpty() ? json.nullNode() : json.readTree(res);
    }
}

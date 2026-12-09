package com.pestcare.config;

import com.pestcare.amc.VisitFrequency;
import com.pestcare.booking.TimeSlots;
import com.pestcare.catalog.PropertyType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Settings the frontend needs before login. Never put secrets here. */
@RestController
public class PublicConfigController {

    private final AppProperties props;

    public PublicConfigController(AppProperties props) {
        this.props = props;
    }

    @GetMapping("/api/config")
    public Map<String, Object> config() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("companyName", props.company().name());
        m.put("companyPhone", props.company().phone());
        m.put("companyEmail", props.company().email());
        m.put("whatsapp", props.site().whatsapp());
        m.put("hours", props.site().hours());
        m.put("region", props.site().region());
        m.put("cities", props.site().cityList());
        m.put("certifications", props.site().certificationList());
        Map<String, String> social = new LinkedHashMap<>();
        if (AppProperties.notBlank(props.site().facebook())) social.put("facebook", props.site().facebook());
        if (AppProperties.notBlank(props.site().instagram())) social.put("instagram", props.site().instagram());
        if (AppProperties.notBlank(props.site().youtube())) social.put("youtube", props.site().youtube());
        m.put("social", social);
        m.put("razorpayKeyId", props.razorpay().keyId());
        m.put("paymentsMock", !props.razorpay().configured());
        m.put("devMode", props.devMode());
        m.put("timeSlots", TimeSlots.ALL);
        m.put("propertyTypes", Arrays.stream(PropertyType.values())
                .map(p -> Map.of("value", p.name(), "commercial", p.isCommercial())).toList());
        m.put("frequencies", Arrays.stream(VisitFrequency.values())
                .map(f -> Map.of("value", f.name(), "visitsPerYear", f.getVisitsPerYear())).toList());
        m.put("states", INDIAN_STATES);
        return m;
    }

    public static final List<String> INDIAN_STATES = List.of(
            "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana",
            "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
            "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana",
            "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
            "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep",
            "Puducherry");
}

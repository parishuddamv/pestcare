package com.pestcare.catalog;

import com.pestcare.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
public class CatalogController {

    private final ServiceItemRepository services;
    private final PricingService pricing;

    public CatalogController(ServiceItemRepository services, PricingService pricing) {
        this.services = services;
        this.pricing = pricing;
    }

    // ---------- public ----------

    @GetMapping("/api/catalog/services")
    public List<ServiceItem> list(@RequestParam(required = false) ServiceItem.Category category) {
        return services.findByActiveTrueOrderByNameAsc().stream()
                .filter(s -> category == null || s.getCategory() == category
                        || s.getCategory() == ServiceItem.Category.BOTH)
                .toList();
    }

    @GetMapping("/api/catalog/services/{id}")
    public ServiceItem get(@PathVariable Long id) {
        return services.findById(id).filter(ServiceItem::isActive)
                .orElseThrow(() -> ApiException.notFound("Service"));
    }

    @GetMapping("/api/catalog/services/slug/{slug}")
    public ServiceItem bySlug(@PathVariable String slug) {
        return services.findBySlug(slug).filter(ServiceItem::isActive)
                .orElseThrow(() -> ApiException.notFound("Service"));
    }

    public record QuoteRequest(@NotNull Long serviceId, Integer bhk, Integer areaSqft) {}

    @PostMapping("/api/catalog/quote")
    public PricingService.Quote quote(@Valid @RequestBody QuoteRequest req) {
        return pricing.quote(get(req.serviceId()), req.bhk(), req.areaSqft());
    }

    // ---------- admin ----------

    public record ServiceRequest(
            @NotBlank @Size(max = 40) String code,
            @NotBlank @Size(max = 120) String name,
            @Size(max = 1000) String description,
            @NotBlank String pestType,
            @NotNull ServiceItem.Category category,
            @NotNull ServiceItem.PricingUnit pricingUnit,
            @NotNull @PositiveOrZero BigDecimal basePrice,
            @PositiveOrZero BigDecimal unitPrice,
            @NotNull @DecimalMin("0") @DecimalMax("28") BigDecimal gstRate,
            @Min(15) int durationMinutes,
            @Min(0) int warrantyDays,
            @Size(max = 500) String chemicals,
            boolean active,
            @Pattern(regexp = "^$|^[a-z0-9]+(-[a-z0-9]+)*$", message = "use lowercase letters, numbers and hyphens") @Size(max = 60) String slug,
            @Size(max = 300) String tagline,
            @Size(max = 2000) String signs,
            @Size(max = 2000) String inclusions,
            @Size(max = 300) String imageUrl,
            @Size(max = 2000) String processSteps,
            @Size(max = 2000) String highlights,
            @Size(max = 2000) String tips) {}

    @GetMapping("/api/admin/services")
    public List<ServiceItem> adminList() {
        return services.findAllByOrderByNameAsc();
    }

    @PostMapping("/api/admin/services")
    @Transactional
    public ServiceItem create(@Valid @RequestBody ServiceRequest req) {
        if (services.existsByCode(req.code())) throw ApiException.conflict("Service code already exists");
        ServiceItem s = apply(new ServiceItem(), req);
        if (services.existsBySlug(s.getSlug())) throw ApiException.conflict("Another service already uses this page URL");
        return services.save(s);
    }

    @PutMapping("/api/admin/services/{id}")
    @Transactional
    public ServiceItem update(@PathVariable Long id, @Valid @RequestBody ServiceRequest req) {
        ServiceItem s = services.findById(id).orElseThrow(() -> ApiException.notFound("Service"));
        apply(s, req);
        if (services.existsBySlugAndIdNot(s.getSlug(), id)) throw ApiException.conflict("Another service already uses this page URL");
        return s;
    }

    private ServiceItem apply(ServiceItem s, ServiceRequest r) {
        s.setCode(r.code().trim().toUpperCase());
        s.setName(r.name().trim());
        s.setDescription(r.description());
        s.setPestType(r.pestType().trim().toUpperCase());
        s.setCategory(r.category());
        s.setPricingUnit(r.pricingUnit());
        s.setBasePrice(r.basePrice());
        s.setUnitPrice(r.unitPrice() == null ? BigDecimal.ZERO : r.unitPrice());
        s.setGstRate(r.gstRate());
        s.setDurationMinutes(r.durationMinutes());
        s.setWarrantyDays(r.warrantyDays());
        s.setChemicals(r.chemicals());
        s.setActive(r.active());
        s.setSlug(r.slug() == null || r.slug().isBlank() ? slugify(r.name()) : r.slug().trim());
        s.setTagline(blank(r.tagline()));
        s.setSigns(blank(r.signs()));
        s.setInclusions(blank(r.inclusions()));
        s.setImageUrl(blank(r.imageUrl()));
        s.setProcessSteps(blank(r.processSteps()));
        s.setHighlights(blank(r.highlights()));
        s.setTips(blank(r.tips()));
        return s;
    }

    static String slugify(String name) {
        String s = name.toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
        return s.isEmpty() ? "service" : s.length() > 60 ? s.substring(0, 60) : s;
    }

    private static String blank(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }
}

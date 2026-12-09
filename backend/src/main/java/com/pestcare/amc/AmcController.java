package com.pestcare.amc;

import com.pestcare.amc.AmcDtos.*;
import com.pestcare.common.ApiException;
import com.pestcare.config.AuthUser;
import com.pestcare.user.Role;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class AmcController {

    private final AmcService service;

    public AmcController(AmcService service) {
        this.service = service;
    }

    // ---------- customer ----------

    @PostMapping("/api/amc")
    public AmcDto requestQuote(@Valid @RequestBody QuoteRequest req) {
        AuthUser u = AuthUser.current();
        if (u.role() != Role.CUSTOMER) throw ApiException.forbidden();
        return service.requestQuote(u.id(), req);
    }

    @GetMapping("/api/amc")
    public List<AmcDto> mine() {
        return service.mine(AuthUser.current().id());
    }

    @GetMapping("/api/amc/{id}")
    public AmcDto get(@PathVariable Long id) {
        return service.get(id, AuthUser.current());
    }

    // ---------- admin ----------

    @GetMapping("/api/admin/amc")
    public List<AmcDto> all() {
        return service.all();
    }

    @PostMapping("/api/admin/amc")
    public AmcDto create(@Valid @RequestBody AdminCreateRequest req) {
        return service.adminCreate(req);
    }

    @GetMapping("/api/admin/amc/{id}")
    public AmcDto adminGet(@PathVariable Long id) {
        return service.get(id, AuthUser.current());
    }

    @PutMapping("/api/admin/amc/{id}/price")
    public AmcDto price(@PathVariable Long id, @Valid @RequestBody PriceUpdate req) {
        return service.updatePrice(id, req.contractValue());
    }

    @PostMapping("/api/admin/amc/{id}/activate")
    public AmcDto activate(@PathVariable Long id, @Valid @RequestBody ActivateRequest req) {
        return service.adminActivate(id, req.mode());
    }

    @PostMapping("/api/admin/amc/{id}/cancel")
    public AmcDto cancel(@PathVariable Long id) {
        return service.cancel(id);
    }

    @PostMapping("/api/admin/amc/{id}/renew")
    public AmcDto renew(@PathVariable Long id) {
        return service.renew(id);
    }
}

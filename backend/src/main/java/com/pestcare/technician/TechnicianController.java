package com.pestcare.technician;

import com.pestcare.common.ApiException;
import com.pestcare.user.AuthService;
import com.pestcare.user.Role;
import com.pestcare.user.User;
import com.pestcare.user.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/technicians")
public class TechnicianController {

    private final TechnicianProfileRepository profiles;
    private final UserRepository users;
    private final PasswordEncoder encoder;

    public TechnicianController(TechnicianProfileRepository profiles, UserRepository users, PasswordEncoder encoder) {
        this.profiles = profiles;
        this.users = users;
        this.encoder = encoder;
    }

    public record TechnicianDto(Long userId, String name, String phone, boolean active, boolean available,
                                String skills, String baseArea, Double baseLat, Double baseLng, String licenseNo) {
        static TechnicianDto of(TechnicianProfile p) {
            User u = p.getUser();
            return new TechnicianDto(u.getId(), u.getName(), u.getPhone(), u.isActive(), p.isAvailable(),
                    p.getSkills(), p.getBaseArea(), p.getBaseLat(), p.getBaseLng(), p.getLicenseNo());
        }
    }

    public record TechnicianRequest(@NotBlank @Size(max = 120) String name,
                                    @NotBlank String phone,
                                    /** Required when creating; leave blank on update to keep the current one. */
                                    @Size(min = 0, max = 72) String password,
                                    String skills, String baseArea, Double baseLat, Double baseLng,
                                    String licenseNo, Boolean available, Boolean active) {}

    @GetMapping
    @Transactional(readOnly = true)
    public List<TechnicianDto> list() {
        return profiles.findAllByOrderByUserNameAsc().stream().map(TechnicianDto::of).toList();
    }

    @PostMapping
    @Transactional
    public TechnicianDto create(@Valid @RequestBody TechnicianRequest req) {
        String phone = AuthService.normalise(req.phone());
        if (users.findByPhone(phone).isPresent()) throw ApiException.conflict("This phone number is already registered");
        if (req.password() == null || req.password().length() < 6) {
            throw ApiException.badRequest("Password must be at least 6 characters");
        }
        User u = new User();
        u.setRole(Role.TECHNICIAN);
        u.setPhone(phone);
        u.setName(req.name().trim());
        u.setPasswordHash(encoder.encode(req.password()));
        users.save(u);

        TechnicianProfile p = new TechnicianProfile();
        p.setUser(u);
        return TechnicianDto.of(profiles.save(apply(p, req)));
    }

    @PutMapping("/{userId}")
    @Transactional
    public TechnicianDto update(@PathVariable Long userId, @Valid @RequestBody TechnicianRequest req) {
        TechnicianProfile p = profiles.findByUserId(userId).orElseThrow(() -> ApiException.notFound("Technician"));
        User u = p.getUser();
        u.setName(req.name().trim());
        if (req.password() != null && !req.password().isBlank()) {
            if (req.password().length() < 6) throw ApiException.badRequest("Password must be at least 6 characters");
            u.setPasswordHash(encoder.encode(req.password()));
        }
        if (req.active() != null) u.setActive(req.active());
        return TechnicianDto.of(apply(p, req));
    }

    private TechnicianProfile apply(TechnicianProfile p, TechnicianRequest r) {
        p.setSkills(r.skills() == null ? null : r.skills().toUpperCase().replace(" ", ""));
        p.setBaseArea(r.baseArea());
        p.setBaseLat(r.baseLat());
        p.setBaseLng(r.baseLng());
        p.setLicenseNo(r.licenseNo());
        if (r.available() != null) p.setAvailable(r.available());
        return p;
    }
}

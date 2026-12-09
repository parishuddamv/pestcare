package com.pestcare.staff;

import com.pestcare.common.ApiException;
import com.pestcare.config.AuthUser;
import com.pestcare.technician.TechnicianProfile;
import com.pestcare.technician.TechnicianProfileRepository;
import com.pestcare.user.AuthService;
import com.pestcare.user.Role;
import com.pestcare.user.User;
import com.pestcare.user.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

/** Staff accounts (admin only): office roles, technicians' pay, activation. */
@RestController
@RequestMapping("/api/admin/staff")
public class StaffController {

    private static final Set<Role> OFFICE_ROLES = Set.of(Role.ADMIN, Role.MANAGER, Role.DISPATCHER, Role.ACCOUNTANT);

    private final UserRepository users;
    private final TechnicianProfileRepository technicians;
    private final PasswordEncoder encoder;

    public StaffController(UserRepository users, TechnicianProfileRepository technicians, PasswordEncoder encoder) {
        this.users = users;
        this.technicians = technicians;
        this.encoder = encoder;
    }

    public record StaffDto(Long id, String name, String phone, Role role, boolean active,
                           BigDecimal monthlySalary, BigDecimal incentivePerJob) {
        static StaffDto of(User u) {
            return new StaffDto(u.getId(), u.getName(), u.getPhone(), u.getRole(), u.isActive(),
                    u.getMonthlySalary(), u.getIncentivePerJob());
        }
    }

    public record StaffRequest(@NotBlank @Size(max = 120) String name,
                               String phone,
                               Role role,
                               @Size(max = 72) String password,
                               @PositiveOrZero BigDecimal monthlySalary,
                               @PositiveOrZero BigDecimal incentivePerJob,
                               Boolean active) {}

    @GetMapping
    @Transactional(readOnly = true)
    public List<StaffDto> list() {
        return Arrays.stream(Role.values()).filter(Role::isStaff)
                .flatMap(r -> users.findByRoleOrderByNameAsc(r).stream())
                .sorted(Comparator.comparing((User u) -> u.getRole().ordinal()).thenComparing(User::getName))
                .map(StaffDto::of).toList();
    }

    /** Creates an office account. Technicians are added from the Technicians screen. */
    @PostMapping
    @Transactional
    public StaffDto create(@Valid @RequestBody StaffRequest req) {
        if (req.role() == null || !OFFICE_ROLES.contains(req.role())) {
            throw ApiException.badRequest("Role must be ADMIN, MANAGER, DISPATCHER or ACCOUNTANT");
        }
        String phone = AuthService.normalise(req.phone());
        if (users.findByPhone(phone).isPresent()) throw ApiException.conflict("This phone number is already registered");
        if (req.password() == null || req.password().length() < 8) {
            throw ApiException.badRequest("Office passwords must be at least 8 characters");
        }
        User u = new User();
        u.setName(req.name().trim());
        u.setPhone(phone);
        u.setRole(req.role());
        u.setPasswordHash(encoder.encode(req.password()));
        u.setMonthlySalary(req.monthlySalary());
        u.setIncentivePerJob(req.incentivePerJob());
        return StaffDto.of(users.save(u));
    }

    @PutMapping("/{id}")
    @Transactional
    public StaffDto update(@PathVariable Long id, @Valid @RequestBody StaffRequest req) {
        User u = users.findById(id).filter(x -> x.getRole().isStaff()).orElseThrow(() -> ApiException.notFound("Staff member"));
        AuthUser me = AuthUser.current();
        u.setName(req.name().trim());
        if (req.role() != null && req.role() != u.getRole()) {
            if (u.getRole() == Role.TECHNICIAN || !OFFICE_ROLES.contains(req.role())) {
                throw ApiException.badRequest("Office roles can be changed among Admin, Manager, Dispatcher and Accountant");
            }
            if (u.getId().equals(me.id())) throw ApiException.badRequest("You cannot change your own role");
            if (u.getRole() == Role.ADMIN) ensureAnotherAdmin(u);
            u.setRole(req.role());
        }
        if (req.active() != null && req.active() != u.isActive()) {
            if (!req.active() && u.getId().equals(me.id())) throw ApiException.badRequest("You cannot deactivate yourself");
            if (!req.active() && u.getRole() == Role.ADMIN) ensureAnotherAdmin(u);
            u.setActive(req.active());
            if (u.getRole() == Role.TECHNICIAN && !req.active()) {
                technicians.findByUserId(u.getId()).ifPresent((TechnicianProfile p) -> p.setAvailable(false));
            }
        }
        if (req.password() != null && !req.password().isBlank()) {
            int min = u.getRole() == Role.TECHNICIAN ? 6 : 8;
            if (req.password().length() < min) throw ApiException.badRequest("Password must be at least " + min + " characters");
            u.setPasswordHash(encoder.encode(req.password()));
        }
        u.setMonthlySalary(req.monthlySalary());
        u.setIncentivePerJob(req.incentivePerJob());
        return StaffDto.of(u);
    }

    private void ensureAnotherAdmin(User leaving) {
        boolean another = users.findByRoleOrderByNameAsc(Role.ADMIN).stream()
                .anyMatch(a -> a.isActive() && !a.getId().equals(leaving.getId()));
        if (!another) throw ApiException.badRequest("Keep at least one active admin");
    }
}

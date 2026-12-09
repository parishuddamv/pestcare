package com.pestcare.business;

import com.pestcare.amc.AmcContractRepository;
import com.pestcare.amc.AmcService;
import com.pestcare.booking.Booking;
import com.pestcare.booking.BookingRepository;
import com.pestcare.booking.BookingService;
import com.pestcare.booking.BookingStatus;
import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.config.AuthUser;
import com.pestcare.user.*;
import com.pestcare.user.UserDtos.AddressDto;
import com.pestcare.user.UserDtos.AddressRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;

/** Business client portal: a company's sites, team, contracts and visit history. Customers only. */
@RestController
@RequestMapping("/api/portal")
public class PortalController {

    private final BusinessAccountRepository accounts;
    private final UserRepository users;
    private final AddressRepository addresses;
    private final BookingRepository bookings;
    private final AmcContractRepository contracts;
    private final BookingService bookingService;
    private final AmcService amcService;

    public PortalController(BusinessAccountRepository accounts, UserRepository users, AddressRepository addresses,
                            BookingRepository bookings, AmcContractRepository contracts, BookingService bookingService,
                            AmcService amcService) {
        this.accounts = accounts;
        this.users = users;
        this.addresses = addresses;
        this.bookings = bookings;
        this.contracts = contracts;
        this.bookingService = bookingService;
        this.amcService = amcService;
    }

    public record Member(Long id, String name, String phone, boolean owner) {}

    public record AccountRequest(@NotBlank @Size(max = 160) String name,
                                 @Pattern(regexp = "^$|^\\d{2}[A-Z]{5}\\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$", message = "is not a valid GSTIN") String gstin,
                                 @Size(max = 600) String billingAddress) {}

    @GetMapping("/account")
    @Transactional(readOnly = true)
    public Map<String, Object> account() {
        User me = me();
        Map<String, Object> m = new LinkedHashMap<>();
        if (me.getBusinessAccountId() == null) {
            m.put("account", null);
            return m;
        }
        Long accId = me.getBusinessAccountId();
        BusinessAccount acc = accounts.findById(accId).orElseThrow(() -> ApiException.notFound("Account"));
        List<Booking> visits = bookings.findByAddress_BusinessAccountIdOrderByScheduledDateDescIdDesc(accId);
        LocalDateRange year = LocalDateRange.thisYear();
        m.put("account", acc);
        m.put("owner", me.isBusinessOwner());
        m.put("sites", addresses.findByBusinessAccountIdOrderBySiteNameAsc(accId).stream().map(AddressDto::of).toList());
        m.put("members", users.findByBusinessAccountIdOrderByNameAsc(accId).stream()
                .map(u -> new Member(u.getId(), u.getName(), u.getPhone(), u.isBusinessOwner())).toList());
        m.put("contracts", contracts.findByAddress_BusinessAccountIdOrderByCreatedAtDesc(accId).stream().map(amcService::toDto).toList());
        m.put("upcomingVisits", visits.stream()
                .filter(b -> !b.getScheduledDate().isBefore(Codes.today()) && b.getStatus() != BookingStatus.CANCELLED
                        && b.getStatus() != BookingStatus.COMPLETED)
                .sorted(Comparator.comparing(Booking::getScheduledDate)).limit(10).map(bookingService::toDto).toList());
        m.put("recentVisits", visits.stream().filter(b -> b.getStatus() == BookingStatus.COMPLETED).limit(20)
                .map(bookingService::toDto).toList());
        m.put("visitsThisYear", visits.stream().filter(b -> b.getStatus() == BookingStatus.COMPLETED
                && year.contains(b.getScheduledDate())).count());
        return m;
    }

    @PostMapping("/account")
    @Transactional
    public Map<String, Object> createAccount(@Valid @RequestBody AccountRequest r) {
        User me = me();
        if (me.getBusinessAccountId() != null) throw ApiException.conflict("You already belong to a business account");
        BusinessAccount acc = new BusinessAccount();
        apply(acc, r);
        accounts.save(acc);
        me.setBusinessAccountId(acc.getId());
        me.setBusinessOwner(true);
        if (me.getBusinessName() == null) me.setBusinessName(acc.getName());
        if (me.getGstin() == null) me.setGstin(acc.getGstin());
        // The owner's existing addresses become the first sites
        for (Address a : addresses.findByUserIdOrderByCreatedAtDesc(me.getId())) {
            if (a.getBusinessAccountId() == null) {
                a.setBusinessAccountId(acc.getId());
                if (a.getSiteName() == null) a.setSiteName(a.getLabel() != null ? a.getLabel() : a.getLine2() != null ? a.getLine2() : a.getCity());
            }
        }
        return account();
    }

    @PutMapping("/account")
    @Transactional
    public Map<String, Object> updateAccount(@Valid @RequestBody AccountRequest r) {
        User me = owner();
        apply(accounts.findById(me.getBusinessAccountId()).orElseThrow(), r);
        return account();
    }

    public record SiteRequest(@NotBlank @Size(max = 120) String siteName, @Valid AddressRequest address) {}

    @PostMapping("/sites")
    @Transactional
    public AddressDto addSite(@Valid @RequestBody SiteRequest r) {
        User me = member();
        if (r.address() == null) throw ApiException.badRequest("Site address is required");
        Address a = AddressController.build(new Address(), me, r.address());
        a.setBusinessAccountId(me.getBusinessAccountId());
        a.setSiteName(r.siteName().trim());
        if (a.getLabel() == null) a.setLabel(a.getSiteName());
        return AddressDto.of(addresses.save(a));
    }

    @PutMapping("/sites/{id}")
    @Transactional
    public AddressDto renameSite(@PathVariable Long id, @Valid @RequestBody SiteRequest r) {
        User me = member();
        Address a = addresses.findById(id).filter(x -> me.getBusinessAccountId().equals(x.getBusinessAccountId()))
                .orElseThrow(() -> ApiException.notFound("Site"));
        a.setSiteName(r.siteName().trim());
        return AddressDto.of(a);
    }

    public record MemberRequest(@NotBlank @Size(max = 120) String name, @NotBlank String phone) {}

    @PostMapping("/members")
    @Transactional
    public Member addMember(@Valid @RequestBody MemberRequest r) {
        User me = owner();
        String phone = AuthService.normalise(r.phone());
        User u = users.findByPhone(phone).orElseGet(() -> {
            User n = new User();
            n.setPhone(phone);
            n.setName(r.name().trim());
            n.setRole(Role.CUSTOMER);
            return users.save(n);
        });
        if (u.getRole() != Role.CUSTOMER) throw ApiException.badRequest("This number belongs to a staff account");
        if (u.getBusinessAccountId() != null && !u.getBusinessAccountId().equals(me.getBusinessAccountId())) {
            throw ApiException.conflict("This person already belongs to another business account");
        }
        u.setBusinessAccountId(me.getBusinessAccountId());
        return new Member(u.getId(), u.getName(), u.getPhone(), u.isBusinessOwner());
    }

    @DeleteMapping("/members/{userId}")
    @Transactional
    public Map<String, Object> removeMember(@PathVariable Long userId) {
        User me = owner();
        if (userId.equals(me.getId())) throw ApiException.badRequest("You cannot remove yourself");
        User u = users.findById(userId).filter(x -> me.getBusinessAccountId().equals(x.getBusinessAccountId()))
                .orElseThrow(() -> ApiException.notFound("Member"));
        u.setBusinessAccountId(null);
        u.setBusinessOwner(false);
        return Map.of("removed", true);
    }

    private void apply(BusinessAccount acc, AccountRequest r) {
        acc.setName(r.name().trim());
        acc.setGstin(r.gstin() == null || r.gstin().isBlank() ? null : r.gstin().trim().toUpperCase());
        acc.setBillingAddress(r.billingAddress() == null || r.billingAddress().isBlank() ? null : r.billingAddress().trim());
    }

    private User me() {
        return users.findById(AuthUser.current().id()).orElseThrow(() -> ApiException.notFound("User"));
    }

    private User member() {
        User u = me();
        if (u.getBusinessAccountId() == null) throw ApiException.badRequest("Create your business account first");
        return u;
    }

    private User owner() {
        User u = member();
        if (!u.isBusinessOwner()) throw ApiException.forbidden();
        return u;
    }

    /** Calendar-year range helper. */
    record LocalDateRange(java.time.LocalDate from, java.time.LocalDate to) {
        static LocalDateRange thisYear() {
            int y = Codes.today().getYear();
            return new LocalDateRange(java.time.LocalDate.of(y, 1, 1), java.time.LocalDate.of(y, 12, 31));
        }

        boolean contains(java.time.LocalDate d) {
            return !d.isBefore(from) && !d.isAfter(to);
        }
    }
}

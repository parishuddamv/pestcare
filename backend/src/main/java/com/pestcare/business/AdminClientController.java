package com.pestcare.business;

import com.pestcare.amc.AmcContractRepository;
import com.pestcare.amc.AmcService;
import com.pestcare.common.ApiException;
import com.pestcare.user.*;
import com.pestcare.user.UserDtos.AddressDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Office view of business clients: their members, sites and contracts. */
@RestController
@RequestMapping("/api/admin/clients")
public class AdminClientController {

    private final BusinessAccountRepository accounts;
    private final UserRepository users;
    private final AddressRepository addresses;
    private final AmcContractRepository contracts;
    private final AmcService amcService;

    public AdminClientController(BusinessAccountRepository accounts, UserRepository users, AddressRepository addresses,
                                 AmcContractRepository contracts, AmcService amcService) {
        this.accounts = accounts;
        this.users = users;
        this.addresses = addresses;
        this.contracts = contracts;
        this.amcService = amcService;
    }

    public record ClientRow(Long id, String name, String gstin, int members, int sites, long activeContracts, String ownerPhone) {}

    @GetMapping
    @Transactional(readOnly = true)
    public List<ClientRow> list() {
        return accounts.findAllByOrderByNameAsc().stream().map(a -> {
            List<User> members = users.findByBusinessAccountIdOrderByNameAsc(a.getId());
            long active = contracts.findByAddress_BusinessAccountIdOrderByCreatedAtDesc(a.getId()).stream()
                    .filter(c -> c.getStatus() == com.pestcare.amc.AmcContract.Status.ACTIVE).count();
            String owner = members.stream().filter(User::isBusinessOwner).map(User::getPhone).findFirst().orElse(null);
            return new ClientRow(a.getId(), a.getName(), a.getGstin(), members.size(),
                    addresses.findByBusinessAccountIdOrderBySiteNameAsc(a.getId()).size(), active, owner);
        }).toList();
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public Map<String, Object> get(@PathVariable Long id) {
        BusinessAccount a = accounts.findById(id).orElseThrow(() -> ApiException.notFound("Client"));
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("account", a);
        m.put("members", users.findByBusinessAccountIdOrderByNameAsc(id).stream().map(UserDtos.UserDto::of).toList());
        m.put("sites", addresses.findByBusinessAccountIdOrderBySiteNameAsc(id).stream().map(AddressDto::of).toList());
        m.put("contracts", contracts.findByAddress_BusinessAccountIdOrderByCreatedAtDesc(id).stream().map(amcService::toDto).toList());
        return m;
    }

    public record CreateRequest(@NotBlank @Size(max = 160) String name, String gstin, String billingAddress,
                                @NotBlank String ownerPhone, @NotBlank String ownerName) {}

    /** Sets up a business account for a client and makes the given customer its owner. */
    @PostMapping
    @Transactional
    public Map<String, Object> create(@Valid @RequestBody CreateRequest r) {
        String phone = AuthService.normalise(r.ownerPhone());
        User owner = users.findByPhone(phone).orElseGet(() -> {
            User u = new User();
            u.setPhone(phone);
            u.setName(r.ownerName().trim());
            u.setRole(Role.CUSTOMER);
            return users.save(u);
        });
        if (owner.getRole() != Role.CUSTOMER) throw ApiException.badRequest("This number belongs to a staff account");
        if (owner.getBusinessAccountId() != null) throw ApiException.conflict("This customer already belongs to a business account");
        BusinessAccount a = new BusinessAccount();
        a.setName(r.name().trim());
        a.setGstin(r.gstin() == null || r.gstin().isBlank() ? null : r.gstin().trim().toUpperCase());
        a.setBillingAddress(r.billingAddress());
        accounts.save(a);
        owner.setBusinessAccountId(a.getId());
        owner.setBusinessOwner(true);
        if (owner.getBusinessName() == null) owner.setBusinessName(a.getName());
        if (owner.getGstin() == null) owner.setGstin(a.getGstin());
        for (Address addr : addresses.findByUserIdOrderByCreatedAtDesc(owner.getId())) {
            if (addr.getBusinessAccountId() == null) {
                addr.setBusinessAccountId(a.getId());
                if (addr.getSiteName() == null) addr.setSiteName(addr.getLabel() != null ? addr.getLabel() : addr.getCity());
            }
        }
        return get(a.getId());
    }
}

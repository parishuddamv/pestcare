package com.pestcare.user;

import com.pestcare.common.ApiException;
import com.pestcare.config.AuthUser;
import com.pestcare.user.UserDtos.AddressDto;
import com.pestcare.user.UserDtos.AddressRequest;
import jakarta.validation.Valid;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/addresses")
public class AddressController {

    private final AddressRepository addresses;
    private final UserRepository users;

    public AddressController(AddressRepository addresses, UserRepository users) {
        this.addresses = addresses;
        this.users = users;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<AddressDto> mine() {
        return addresses.findByUserIdOrderByCreatedAtDesc(AuthUser.current().id()).stream()
                .map(AddressDto::of).toList();
    }

    @PostMapping
    @Transactional
    public AddressDto create(@Valid @RequestBody AddressRequest req) {
        User user = users.findById(AuthUser.current().id()).orElseThrow(() -> ApiException.notFound("User"));
        return AddressDto.of(addresses.save(build(new Address(), user, req)));
    }

    @PutMapping("/{id}")
    @Transactional
    public AddressDto update(@PathVariable Long id, @Valid @RequestBody AddressRequest req) {
        Address a = addresses.findById(id).orElseThrow(() -> ApiException.notFound("Address"));
        if (!a.getUser().getId().equals(AuthUser.current().id())) throw ApiException.forbidden();
        return AddressDto.of(build(a, a.getUser(), req));
    }

    public static Address build(Address a, User user, AddressRequest req) {
        a.setUser(user);
        a.setLabel(AuthService.blankToNull(req.label()));
        a.setLine1(req.line1().trim());
        a.setLine2(AuthService.blankToNull(req.line2()));
        a.setCity(req.city().trim());
        a.setState(req.state().trim());
        a.setPincode(req.pincode().trim());
        a.setLat(req.lat());
        a.setLng(req.lng());
        return a;
    }
}

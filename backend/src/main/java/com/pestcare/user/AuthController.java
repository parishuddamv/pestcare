package com.pestcare.user;

import com.pestcare.config.AuthUser;
import com.pestcare.user.UserDtos.*;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping("/otp/request")
    public Map<String, Object> requestOtp(@Valid @RequestBody OtpRequest req) {
        return auth.requestOtp(req.phone());
    }

    @PostMapping("/otp/verify")
    public AuthResponse verifyOtp(@Valid @RequestBody OtpVerify req) {
        return auth.verifyOtp(req);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        return auth.login(req);
    }

    @GetMapping("/me")
    public UserDto me() {
        return auth.me(AuthUser.current().id());
    }

    @PutMapping("/me")
    public UserDto updateMe(@Valid @RequestBody ProfileUpdate req) {
        return auth.updateProfile(AuthUser.current().id(), req);
    }
}

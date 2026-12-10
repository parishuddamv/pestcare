package com.pestcare.user;

import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.config.AppProperties;
import com.pestcare.config.JwtService;
import com.pestcare.notification.NotificationService;
import com.pestcare.user.UserDtos.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class AuthService {

    private static final int OTP_TTL_MINUTES = 5;
    private static final int MAX_OTP_PER_HOUR = 5;
    private static final int MAX_ATTEMPTS = 5;

    private final UserRepository users;
    private final OtpCodeRepository otps;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final NotificationService notifications;
    private final AppProperties props;

    public AuthService(UserRepository users, OtpCodeRepository otps, PasswordEncoder encoder, JwtService jwt,
                       NotificationService notifications, AppProperties props) {
        this.users = users;
        this.otps = otps;
        this.encoder = encoder;
        this.jwt = jwt;
        this.notifications = notifications;
        this.props = props;
    }

    @Transactional
    public Map<String, Object> requestOtp(String rawPhone) {
        String phone = normalise(rawPhone);
        if (otps.countByPhoneAndCreatedAtAfter(phone, LocalDateTime.now().minusHours(1)) >= MAX_OTP_PER_HOUR) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many OTP requests. Try again in an hour.");
        }
        rejectStaff(users.findByPhone(phone).orElse(null));
        String code = Codes.otp();
        OtpCode otp = new OtpCode();
        otp.setPhone(phone);
        otp.setCodeHash(encoder.encode(code));
        otp.setExpiresAt(LocalDateTime.now().plusMinutes(OTP_TTL_MINUTES));
        otps.save(otp);
        notifications.sendOtp(phone, code);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("sent", true);
        res.put("newUser", users.findByPhone(phone).isEmpty());
        if (props.devMode()) {
            res.put("devOtp", code); // convenience for local testing only
        }
        return res;
    }

    // noRollbackFor keeps the attempt counter when a wrong OTP is entered
    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse verifyOtp(OtpVerify req) {
        String phone = normalise(req.phone());
        OtpCode otp = otps.findFirstByPhoneAndUsedFalseOrderByCreatedAtDesc(phone)
                .orElseThrow(() -> ApiException.badRequest("Please request a new OTP"));
        if (otp.getExpiresAt().isBefore(LocalDateTime.now()) || otp.getAttempts() >= MAX_ATTEMPTS) {
            throw ApiException.badRequest("OTP expired. Please request a new one.");
        }
        otp.setAttempts(otp.getAttempts() + 1);
        if (!encoder.matches(req.otp().trim(), otp.getCodeHash())) {
            throw ApiException.badRequest("Incorrect OTP");
        }
        otp.setUsed(true);

        User user = users.findByPhone(phone).orElseGet(() -> {
            User u = new User();
            u.setPhone(phone);
            u.setName(req.name() != null && !req.name().isBlank() ? req.name().trim() : "Customer");
            u.setRole(Role.CUSTOMER);
            return users.save(u);
        });
        rejectStaff(user);
        if (!user.isActive()) {
            throw ApiException.forbidden();
        }
        return new AuthResponse(jwt.issue(user), UserDto.of(user));
    }

    /** OTP login is for customers only; staff accounts must sign in with their password. */
    private static void rejectStaff(User user) {
        if (user != null && user.getRole().isStaff()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This number belongs to a staff account. Please use Staff login with your password.");
        }
    }

    /** Password login, used by admin and technician accounts. */
    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        String phone = normalise(req.phone());
        User user = users.findByPhone(phone)
                .filter(u -> u.getPasswordHash() != null && u.isActive())
                .filter(u -> encoder.matches(req.password(), u.getPasswordHash()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Wrong phone number or password"));
        return new AuthResponse(jwt.issue(user), UserDto.of(user));
    }

    @Transactional(readOnly = true)
    public UserDto me(Long userId) {
        return UserDto.of(users.findById(userId).orElseThrow(() -> ApiException.notFound("User")));
    }

    @Transactional
    public UserDto updateProfile(Long userId, ProfileUpdate req) {
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        u.setName(req.name().trim());
        u.setEmail(blankToNull(req.email()));
        u.setBusinessName(blankToNull(req.businessName()));
        u.setGstin(blankToNull(req.gstin()));
        return UserDto.of(u);
    }

    /** Accepts "+91 98450 12345", "098450-12345" etc. and returns "9845012345". */
    public static String normalise(String raw) {
        String digits = raw == null ? "" : raw.replaceAll("\\D", "");
        if (digits.length() == 12 && digits.startsWith("91")) digits = digits.substring(2);
        if (digits.length() == 11 && digits.startsWith("0")) digits = digits.substring(1);
        if (!Codes.isIndianMobile(digits)) {
            throw ApiException.badRequest("Enter a valid 10-digit Indian mobile number");
        }
        return digits;
    }

    static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}

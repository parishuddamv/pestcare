package com.pestcare.user;

import jakarta.validation.constraints.*;

public final class UserDtos {

    private UserDtos() {}

    public record UserDto(Long id, String name, String phone, String email, Role role,
                          String businessName, String gstin, boolean active,
                          java.util.Set<Permission> permissions, Long businessAccountId, boolean businessOwner) {
        public static UserDto of(User u) {
            return new UserDto(u.getId(), u.getName(), u.getPhone(), u.getEmail(), u.getRole(),
                    u.getBusinessName(), u.getGstin(), u.isActive(), u.getRole().getPermissions(),
                    u.getBusinessAccountId(), u.isBusinessOwner());
        }
    }

    public record AddressDto(Long id, String label, String line1, String line2, String city, String state,
                             String pincode, Double lat, Double lng, String full, String siteName, Long businessAccountId) {
        public static AddressDto of(Address a) {
            return new AddressDto(a.getId(), a.getLabel(), a.getLine1(), a.getLine2(), a.getCity(), a.getState(),
                    a.getPincode(), a.getLat(), a.getLng(), a.singleLine(), a.getSiteName(), a.getBusinessAccountId());
        }
    }

    public record AddressRequest(
            String label,
            @NotBlank @Size(max = 250) String line1,
            @Size(max = 250) String line2,
            @NotBlank @Size(max = 80) String city,
            @NotBlank @Size(max = 60) String state,
            @NotBlank @Pattern(regexp = "^[1-9]\\d{5}$", message = "must be a 6-digit PIN code") String pincode,
            Double lat,
            Double lng) {}

    public record OtpRequest(@NotBlank String phone) {}

    public record OtpVerify(@NotBlank String phone, @NotBlank String otp, String name) {}

    public record LoginRequest(@NotBlank String phone, @NotBlank String password) {}

    public record ProfileUpdate(@NotBlank @Size(max = 120) String name,
                                @Email String email,
                                @Size(max = 160) String businessName,
                                @Pattern(regexp = "^$|^\\d{2}[A-Z]{5}\\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$",
                                        message = "is not a valid GSTIN") String gstin) {}

    public record AuthResponse(String token, UserDto user) {}
}

package com.pestcare.config;

import com.pestcare.common.ApiException;
import com.pestcare.user.Role;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/** The authenticated caller, taken from the JWT. */
public record AuthUser(Long id, Role role, String name) {

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }

    /** Admin, manager, dispatcher or accountant. */
    public boolean isOffice() {
        return role.isOffice();
    }

    public static AuthUser current() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof AuthUser user)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Please log in");
        }
        return user;
    }
}

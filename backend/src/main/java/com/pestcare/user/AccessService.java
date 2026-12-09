package com.pestcare.user;

import com.pestcare.config.AuthUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Business-account sharing: members of one company can see each other's sites, visits and invoices. */
@Service
public class AccessService {

    private final UserRepository users;

    public AccessService(UserRepository users) {
        this.users = users;
    }

    @Transactional(readOnly = true)
    public Long businessAccountOf(Long userId) {
        return users.findById(userId).map(User::getBusinessAccountId).orElse(null);
    }

    /** True when the address is a site of the caller's business account. */
    @Transactional(readOnly = true)
    public boolean canSeeAddress(AuthUser me, Address address) {
        if (address == null || address.getBusinessAccountId() == null) return false;
        Long mine = businessAccountOf(me.id());
        return mine != null && mine.equals(address.getBusinessAccountId());
    }

    /** True when both users belong to the same business account. */
    @Transactional(readOnly = true)
    public boolean sameBusinessAccount(AuthUser me, Long otherUserId) {
        Long mine = businessAccountOf(me.id());
        return mine != null && mine.equals(businessAccountOf(otherUserId));
    }
}

package com.pestcare.user;

import java.util.EnumSet;
import java.util.Set;

import static com.pestcare.user.Permission.*;

public enum Role {
    CUSTOMER(EnumSet.noneOf(Permission.class)),
    /** Owner: everything. */
    ADMIN(EnumSet.allOf(Permission.class)),
    /** Runs daily operations; no salaries, expenses or staff accounts. */
    MANAGER(EnumSet.of(DASHBOARD, DISPATCH, AMC, CATALOG, INVENTORY, LEAVES, SELF)),
    /** Telecaller / dispatcher: takes bookings and assigns technicians. */
    DISPATCHER(EnumSet.of(DASHBOARD, DISPATCH, SELF)),
    /** Invoices, expenses, reports and payouts. */
    ACCOUNTANT(EnumSet.of(DASHBOARD, FINANCE, SELF)),
    TECHNICIAN(EnumSet.of(SELF));

    private final Set<Permission> permissions;

    Role(Set<Permission> permissions) {
        this.permissions = permissions;
    }

    public Set<Permission> getPermissions() {
        return permissions;
    }

    public boolean has(Permission p) {
        return permissions.contains(p);
    }

    /** Office roles that work from the admin screens. */
    public boolean isOffice() {
        return has(DASHBOARD);
    }

    public boolean isStaff() {
        return this != CUSTOMER;
    }
}

package com.pestcare.user;

/** What a staff role can do. Each maps to a group of /api/admin/** URLs in SecurityConfig. */
public enum Permission {
    /** Dashboard and notification log. */
    DASHBOARD,
    /** Bookings, enquiries, customers, live tracking, viewing attendance. */
    DISPATCH,
    /** Annual contracts and business client accounts. */
    AMC,
    /** Services, prices and the blog. */
    CATALOG,
    /** Invoices, expenses, profit reports and payouts. */
    FINANCE,
    /** Chemical and equipment stock. */
    INVENTORY,
    /** Approve or reject leave. */
    LEAVES,
    /** Staff accounts, technicians, salaries and everything else under /api/admin. */
    STAFF,
    /** Own attendance, leave and performance (/api/staff/me). */
    SELF
}

package com.pestcare.notification;

/**
 * Each event maps to a WhatsApp template (approve these in Meta Business Manager with the same name and
 * body parameters in the same order) and a plain-text body used for SMS and logs.
 * {1}, {2}... are filled from the params passed to NotificationService.notify().
 */
public enum NotificationEvent {
    BOOKING_CONFIRMED("pc_booking_confirmed",
            "Hi {1}, your {2} booking {3} is confirmed for {4}, {5}. We will share technician details soon."),
    TECHNICIAN_ASSIGNED("pc_technician_assigned",
            "Hi {1}, technician {2} ({3}) will visit for booking {4} on {5}, {6}."),
    JOB_ASSIGNED("pc_job_assigned",
            "New job {1}: {2} at {3} on {4}, {5}. Open the PestCare app for details."),
    TECHNICIAN_STARTED("pc_technician_started",
            "Hi {1}, your technician has started the {2} service for booking {3}."),
    JOB_COMPLETED("pc_job_completed",
            "Hi {1}, your {2} service ({3}) is complete. Warranty: {4} days. Please rate us: {5}"),
    PAYMENT_RECEIVED("pc_payment_received",
            "Payment of Rs. {1} received for {2}. Invoice {3}. Thank you for choosing us!"),
    VISIT_REMINDER("pc_visit_reminder",
            "Reminder: your {1} visit ({2}) is scheduled tomorrow, {3}, {4}."),
    AMC_ACTIVATED("pc_amc_activated",
            "Hi {1}, your annual contract {2} is active from {3} to {4} with {5} scheduled visits."),
    AMC_RENEWAL_DUE("pc_amc_renewal_due",
            "Hi {1}, your annual contract {2} ends on {3}. Reply or call us to renew and stay pest-free."),
    ENQUIRY_RECEIVED("pc_enquiry_received",
            "Hi {1}, thank you for contacting {2}. Our team will call you shortly. Reference: {3}."),
    /** Sent to the office alert number. */
    NEW_ENQUIRY("pc_new_enquiry",
            "New website enquiry: {1}, {2}, area {3}, pest {4}. Call back soon."),
    TECHNICIAN_ON_THE_WAY("pc_technician_on_the_way",
            "Hi {1}, {2} is on the way for booking {3}. Track live: {4}"),
    LEAVE_DECIDED("pc_leave_decided",
            "Hi {1}, your leave request for {2} has been {3}."),
    /** Sent to the office alert number. */
    LOW_STOCK("pc_low_stock",
            "Low stock alert: {1} item(s) are at or below reorder level: {2}.");

    private final String whatsappTemplate;
    private final String text;

    NotificationEvent(String whatsappTemplate, String text) {
        this.whatsappTemplate = whatsappTemplate;
        this.text = text;
    }

    public String getWhatsappTemplate() {
        return whatsappTemplate;
    }

    public String render(String... params) {
        String out = text;
        for (int i = 0; i < params.length; i++) {
            out = out.replace("{" + (i + 1) + "}", params[i] == null ? "" : params[i]);
        }
        return out;
    }
}

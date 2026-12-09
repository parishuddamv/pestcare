package com.pestcare.booking;

import java.util.List;

public final class TimeSlots {

    public static final List<String> ALL = List.of("09:00-11:00", "11:00-13:00", "14:00-16:00", "16:00-18:00");

    private TimeSlots() {}

    public static boolean valid(String slot) {
        return ALL.contains(slot);
    }

    /** Human label, e.g. "9:00 AM - 11:00 AM". */
    public static String label(String slot) {
        String[] parts = slot.split("-");
        return fmt(parts[0]) + " - " + fmt(parts[1]);
    }

    private static String fmt(String hhmm) {
        int h = Integer.parseInt(hhmm.substring(0, 2));
        String m = hhmm.substring(3);
        String ampm = h >= 12 ? "PM" : "AM";
        int h12 = h % 12 == 0 ? 12 : h % 12;
        return h12 + ":" + m + " " + ampm;
    }
}

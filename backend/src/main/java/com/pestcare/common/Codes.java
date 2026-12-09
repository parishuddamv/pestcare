package com.pestcare.common;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/** Small helpers for human-friendly reference numbers and Indian dates. */
public final class Codes {

    public static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final DateTimeFormatter YYMMDD = DateTimeFormatter.ofPattern("yyMMdd");

    private Codes() {}

    public static LocalDate today() {
        return LocalDate.now(IST);
    }

    /** e.g. BK261209-7KQ2 */
    public static String reference(String prefix) {
        StringBuilder sb = new StringBuilder(prefix).append(today().format(YYMMDD)).append('-');
        for (int i = 0; i < 4; i++) {
            sb.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        }
        return sb.toString();
    }

    public static String otp() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    /** Indian financial year label, April to March. 2026-12-09 gives "2026-27". */
    public static String financialYear(LocalDate date) {
        int start = date.getMonthValue() >= 4 ? date.getYear() : date.getYear() - 1;
        return start + "-" + String.format("%02d", (start + 1) % 100);
    }

    public static boolean isIndianMobile(String phone) {
        return phone != null && phone.matches("^[6-9]\\d{9}$");
    }
}

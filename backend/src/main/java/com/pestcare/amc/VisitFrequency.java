package com.pestcare.amc;

public enum VisitFrequency {
    MONTHLY(12), BIMONTHLY(6), QUARTERLY(4), HALF_YEARLY(2);

    private final int visitsPerYear;

    VisitFrequency(int visitsPerYear) {
        this.visitsPerYear = visitsPerYear;
    }

    public int getVisitsPerYear() {
        return visitsPerYear;
    }

    public int monthsBetweenVisits() {
        return 12 / visitsPerYear;
    }
}

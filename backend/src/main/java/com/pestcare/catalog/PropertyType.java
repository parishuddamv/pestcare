package com.pestcare.catalog;

public enum PropertyType {
    APARTMENT(false), INDEPENDENT_HOUSE(false), VILLA(false),
    OFFICE(true), SHOP(true), RESTAURANT(true), HOTEL(true), HOSPITAL(true),
    WAREHOUSE(true), FACTORY(true), SCHOOL(true), OTHER(true);

    private final boolean commercial;

    PropertyType(boolean commercial) {
        this.commercial = commercial;
    }

    public boolean isCommercial() {
        return commercial;
    }
}

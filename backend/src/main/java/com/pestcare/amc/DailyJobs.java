package com.pestcare.amc;

import com.pestcare.booking.Booking;
import com.pestcare.booking.BookingRepository;
import com.pestcare.booking.BookingStatus;
import com.pestcare.booking.TimeSlots;
import com.pestcare.common.Codes;
import com.pestcare.notification.NotificationEvent;
import com.pestcare.notification.Notifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.Map;

/** Runs once a day: visit reminders, AMC renewal reminders, and expiring finished contracts. */
@Component
public class DailyJobs {

    private static final Logger log = LoggerFactory.getLogger(DailyJobs.class);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEE, d MMM");

    private final BookingRepository bookings;
    private final AmcContractRepository contracts;
    private final Notifier notifier;
    private final com.pestcare.inventory.InventoryService inventory;
    private final com.pestcare.config.AppProperties props;

    public DailyJobs(BookingRepository bookings, AmcContractRepository contracts, Notifier notifier,
                     com.pestcare.inventory.InventoryService inventory, com.pestcare.config.AppProperties props) {
        this.bookings = bookings;
        this.contracts = contracts;
        this.notifier = notifier;
        this.inventory = inventory;
        this.props = props;
    }

    @Transactional
    public Map<String, Integer> run() {
        LocalDate today = Codes.today();
        LocalDate tomorrow = today.plusDays(1);
        Map<String, Integer> result = new LinkedHashMap<>();

        int reminders = 0;
        for (Booking b : bookings.findByScheduledDateAndStatusIn(tomorrow,
                EnumSet.of(BookingStatus.CONFIRMED, BookingStatus.ASSIGNED))) {
            notifier.send(b.getCustomer().getPhone(), NotificationEvent.VISIT_REMINDER,
                    b.getService().getName(), b.getBookingNo(), tomorrow.format(DAY), TimeSlots.label(b.getTimeSlot()));
            reminders++;
        }
        result.put("visitReminders", reminders);

        int renewals = 0;
        for (AmcContract c : contracts.findByStatusAndEndDateBetweenAndRenewalRemindedFalse(
                AmcContract.Status.ACTIVE, today, today.plusDays(30))) {
            String name = c.getBusinessName() != null ? c.getBusinessName() : c.getCustomer().getName();
            notifier.send(c.getCustomer().getPhone(), NotificationEvent.AMC_RENEWAL_DUE,
                    name, c.getContractNo(), c.getEndDate().toString());
            c.setRenewalReminded(true);
            renewals++;
        }
        result.put("renewalReminders", renewals);

        int expired = 0;
        for (AmcContract c : contracts.findByStatusAndEndDateBefore(AmcContract.Status.ACTIVE, today)) {
            c.setStatus(AmcContract.Status.EXPIRED);
            expired++;
        }
        result.put("contractsExpired", expired);

        var low = inventory.lowStock();
        if (!low.isEmpty() && com.pestcare.config.AppProperties.notBlank(props.site().alertPhone())) {
            String names = low.stream().limit(5).map(com.pestcare.inventory.InventoryItem::getName)
                    .reduce((a, b) -> a + ", " + b).orElse("");
            notifier.send(props.site().alertPhone(), NotificationEvent.LOW_STOCK, String.valueOf(low.size()), names);
        }
        result.put("lowStockItems", low.size());

        log.info("Daily jobs finished: {}", result);
        return result;
    }
}

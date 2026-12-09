package com.pestcare.catalog;

import com.pestcare.booking.Booking;
import com.pestcare.booking.BookingRepository;
import com.pestcare.booking.BookingStatus;
import com.pestcare.config.AppProperties;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Real customer ratings for the public website. Only first name, last initial and city are shown,
 * and customers are told this when they leave a review.
 */
@RestController
public class ReviewController {

    private final BookingRepository bookings;
    private final AppProperties props;

    public ReviewController(BookingRepository bookings, AppProperties props) {
        this.bookings = bookings;
        this.props = props;
    }

    public record Review(String name, String city, int rating, String text, String service, LocalDate date) {}

    @GetMapping("/api/catalog/reviews")
    @Transactional(readOnly = true)
    public Map<String, Object> reviews(@RequestParam(required = false) Long serviceId) {
        List<Booking> top = bookings.publicReviews(serviceId, PageRequest.of(0, 6));
        List<Review> list = top.stream().map(b -> new Review(
                shortName(b.getCustomer().getName()),
                b.getAddress().getCity(),
                b.getRating(),
                b.getFeedback(),
                b.getService().getName(),
                b.getCompletedAt() == null ? null : b.getCompletedAt().toLocalDate())).toList();

        Double avg = bookings.averageRating();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("averageRating", avg == null ? 0 : Math.round(avg * 10) / 10.0);
        m.put("reviewCount", bookings.countByRatingIsNotNull());
        m.put("homesServed", props.site().homesServedBase() + bookings.countCustomersWithStatus(BookingStatus.COMPLETED));
        m.put("reviews", list);
        return m;
    }

    /** "Priya Sharma" -> "Priya S." */
    static String shortName(String full) {
        if (full == null || full.isBlank()) return "Customer";
        String[] parts = full.trim().split("\\s+");
        return parts.length == 1 ? parts[0] : parts[0] + " " + parts[parts.length - 1].charAt(0) + ".";
    }
}

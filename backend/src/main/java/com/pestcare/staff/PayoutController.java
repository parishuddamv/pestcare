package com.pestcare.staff;

import com.pestcare.common.Codes;
import com.pestcare.config.AuthUser;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.YearMonth;
import java.util.List;

@RestController
public class PayoutController {

    private final PayoutService service;

    public PayoutController(PayoutService service) {
        this.service = service;
    }

    @GetMapping("/api/admin/payouts")
    public List<PayoutService.PayRow> month(@RequestParam(required = false) String month) {
        return service.month(month != null ? YearMonth.parse(month) : YearMonth.now(Codes.IST));
    }

    @PostMapping("/api/admin/payouts/pay")
    public Payout pay(@RequestBody PayoutService.PayRequest req) {
        return service.pay(req, AuthUser.current().id());
    }

    @GetMapping("/api/admin/payouts/export.csv")
    public ResponseEntity<byte[]> export(@RequestParam String month) {
        StringBuilder sb = new StringBuilder("Name,Role,Present,Working days,Paid leave,Unpaid leave,Absent,Jobs,Avg rating,"
                + "Cash collected,Base salary,Incentive,Deduction,Net,Paid\n");
        for (PayoutService.PayRow r : service.month(YearMonth.parse(month))) {
            sb.append('"').append(r.name().replace("\"", "\"\"")).append("\",")
                    .append(r.role()).append(',').append(r.presentDays()).append(',').append(r.workingDays()).append(',')
                    .append(r.paidLeaveDays()).append(',').append(r.unpaidLeaveDays()).append(',').append(r.absentDays()).append(',')
                    .append(r.performance().jobsCompleted()).append(',')
                    .append(r.performance().averageRating() == null ? "" : r.performance().averageRating()).append(',')
                    .append(r.performance().cashCollected()).append(',').append(r.baseSalary()).append(',')
                    .append(r.incentive()).append(',').append(r.deduction()).append(',').append(r.netAmount()).append(',')
                    .append(r.paid() ? r.paidAmount() : "").append('\n');
        }
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("payouts_" + month + ".csv").build().toString())
                .body(sb.toString().getBytes(StandardCharsets.UTF_8));
    }
}

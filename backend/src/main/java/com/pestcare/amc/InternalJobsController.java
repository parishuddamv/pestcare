package com.pestcare.amc;

import com.pestcare.common.ApiException;
import com.pestcare.config.AppProperties;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

/**
 * On Cloud Run, Cloud Scheduler calls POST /api/internal/jobs/daily every morning with the X-Job-Token header.
 * On a VM or locally, set JOBS_IN_PROCESS=true to run it with @Scheduled instead.
 */
@RestController
public class InternalJobsController {

    private final DailyJobs jobs;
    private final AppProperties props;

    public InternalJobsController(DailyJobs jobs, AppProperties props) {
        this.jobs = jobs;
        this.props = props;
    }

    @PostMapping("/api/internal/jobs/daily")
    public Map<String, Integer> daily(@RequestHeader(value = "X-Job-Token", required = false) String token) {
        String expected = props.jobs().token();
        if (token == null || expected == null || expected.isBlank()
                || !MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), token.getBytes(StandardCharsets.UTF_8))) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid job token");
        }
        return jobs.run();
    }

    @Scheduled(cron = "0 0 7 * * *", zone = "Asia/Kolkata")
    public void scheduled() {
        if (props.jobs().inProcess()) jobs.run();
    }
}

package com.pestcare.user;

import com.pestcare.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Creates the first admin account on an empty database. Change its password after first login. */
@Component
public class DataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final AppProperties props;

    public DataSeeder(UserRepository users, PasswordEncoder encoder, AppProperties props) {
        this.users = users;
        this.encoder = encoder;
        this.props = props;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (users.existsByRole(Role.ADMIN)) return;
        User admin = new User();
        admin.setName(props.seed().adminName());
        admin.setPhone(props.seed().adminPhone());
        admin.setPasswordHash(encoder.encode(props.seed().adminPassword()));
        admin.setRole(Role.ADMIN);
        users.save(admin);
        log.info("Created initial admin account for phone {}", admin.getPhone());
    }
}

package com.pestcare.config;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, JwtAuthFilter jwtFilter) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> {})
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(e -> e.authenticationEntryPoint((req, res, ex) -> {
                    res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    res.setContentType("application/json");
                    res.getWriter().write("{\"status\":401,\"message\":\"Please log in\"}");
                }))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/actuator/health/**", "/actuator/health").permitAll()
                        .requestMatchers("/api/auth/otp/**", "/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/catalog/**", "/api/config", "/api/blog/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/catalog/quote").permitAll()
                        .requestMatchers("/api/payments/webhook").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/enquiries").permitAll()
                        .requestMatchers("/api/internal/**").permitAll() // protected by X-Job-Token
                        // Office screens: each URL group needs one permission (see Role / Permission)
                        .requestMatchers("/api/admin/dashboard", "/api/admin/notifications").hasAuthority("PERM_DASHBOARD")
                        .requestMatchers(HttpMethod.GET, "/api/admin/technicians")
                            .hasAnyAuthority("PERM_DISPATCH", "PERM_STAFF", "PERM_INVENTORY", "PERM_FINANCE")
                        .requestMatchers("/api/admin/bookings/**", "/api/admin/enquiries/**", "/api/admin/customers/**",
                                "/api/admin/tracking/**").hasAuthority("PERM_DISPATCH")
                        .requestMatchers("/api/admin/attendance/**").hasAnyAuthority("PERM_DISPATCH", "PERM_LEAVES", "PERM_STAFF")
                        .requestMatchers("/api/admin/leaves/**").hasAnyAuthority("PERM_LEAVES", "PERM_STAFF")
                        .requestMatchers("/api/admin/amc/**", "/api/admin/clients/**").hasAuthority("PERM_AMC")
                        .requestMatchers("/api/admin/services/**", "/api/admin/blog/**").hasAuthority("PERM_CATALOG")
                        .requestMatchers("/api/admin/invoices/**", "/api/admin/expenses/**", "/api/admin/reports/**",
                                "/api/admin/payouts/**").hasAuthority("PERM_FINANCE")
                        .requestMatchers("/api/admin/inventory/**").hasAuthority("PERM_INVENTORY")
                        .requestMatchers("/api/admin/**").hasAuthority("PERM_STAFF")
                        .requestMatchers("/api/staff/**").hasAuthority("PERM_SELF")
                        .requestMatchers("/api/tech/**").hasRole("TECHNICIAN")
                        .requestMatchers("/api/portal/**").hasRole("CUSTOMER")
                        .anyRequest().authenticated())
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(AppProperties props) {
        CorsConfiguration cfg = new CorsConfiguration();
        cfg.setAllowedOrigins(props.corsOriginList());
        cfg.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        cfg.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        cfg.setExposedHeaders(List.of("Content-Disposition"));
        cfg.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cfg);
        return source;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}

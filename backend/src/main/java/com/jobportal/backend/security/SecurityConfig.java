package com.jobportal.backend.security;

import java.util.Arrays;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    @Value("${cors.allowed-origins:http://localhost:3000,https://magenta-platypus-752473.netlify.app}")
    private String allowedOrigins;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((req, res, authEx) -> {
                    res.setStatus(HttpStatus.UNAUTHORIZED.value());
                    res.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    res.getWriter().write(
                            "{\"success\":false,\"message\":\"Please log in to continue.\"}");
                })
                .accessDeniedHandler((req, res, deniedEx) -> {
                    res.setStatus(HttpStatus.FORBIDDEN.value());
                    res.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    res.getWriter().write(
                            "{\"success\":false,\"message\":\"You do not have permission to perform this action.\"}");
                })
            )
            .authorizeHttpRequests(auth -> auth
                // CORS preflight
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                // Public auth endpoints
                .requestMatchers(
                    HttpMethod.POST,
                    "/api/users/register",
                    "/api/users/login",
                    "/api/users/resend-verification",
                    "/api/users/forgot-password",
                    "/api/users/reset-password"
                ).permitAll()
                .requestMatchers(HttpMethod.GET, "/api/users/verify").permitAll()

                // Public read-only job catalog endpoints
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/jobs",
                    "/api/jobs/*",
                    "/api/categories",
                    "/api/categories/*",
                    "/api/companies",
                    "/api/companies/*"
                ).permitAll()

                // Admin-only endpoints
                .requestMatchers(HttpMethod.GET, "/api/users").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/users/*/verify").hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/categories/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/categories/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/categories/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/employers").hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/employers/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/employers/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/jobseekers/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/jobseekers/**").hasRole("ADMIN")

                // Authenticated current user & user detail (controller enforces ownership)
                .requestMatchers(HttpMethod.GET, "/api/users/me", "/api/users/*").authenticated()

                // Employer & Admin job management (controller enforces ownership)
                .requestMatchers(HttpMethod.POST, "/api/jobs/**").hasAnyRole("EMPLOYER", "ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/jobs/**").hasAnyRole("EMPLOYER", "ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/jobs/**").hasAnyRole("EMPLOYER", "ADMIN")

                // Employer & Admin company management (controller enforces ownership)
                .requestMatchers(HttpMethod.POST, "/api/companies/**").hasAnyRole("EMPLOYER", "ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/companies/**").hasAnyRole("EMPLOYER", "ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/companies/**").hasAnyRole("EMPLOYER", "ADMIN")

                // Employer profile lookup/update (controller enforces ownership)
                .requestMatchers(HttpMethod.GET, "/api/employers/user/*", "/api/employers/*")
                    .hasAnyRole("EMPLOYER", "ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/employers/*")
                    .hasAnyRole("EMPLOYER", "ADMIN")

                // JobSeeker directory & profile (controller enforces ownership)
                .requestMatchers(HttpMethod.GET, "/api/jobseekers")
                    .hasAnyRole("EMPLOYER", "ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/jobseekers/user/*", "/api/jobseekers/*")
                    .hasAnyRole("JOBSEEKER", "EMPLOYER", "ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/jobseekers/*")
                    .hasAnyRole("JOBSEEKER", "ADMIN")

                // Resumes (controller enforces ownership & hiring-employer access)
                .requestMatchers(HttpMethod.GET, "/api/resumes", "/api/resumes/*")
                    .hasAnyRole("JOBSEEKER", "EMPLOYER", "ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/resumes/*/view")
                    .hasAnyRole("JOBSEEKER", "EMPLOYER", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/resumes/add", "/api/resumes/*/upload")
                    .hasAnyRole("JOBSEEKER", "ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/resumes/*")
                    .hasAnyRole("JOBSEEKER", "ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/resumes/*")
                    .hasAnyRole("JOBSEEKER", "ADMIN")

                // Applications (controller enforces ownership & job-employer access)
                .requestMatchers(HttpMethod.GET, "/api/applications", "/api/applications/*")
                    .hasAnyRole("JOBSEEKER", "EMPLOYER", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/applications/add")
                    .hasAnyRole("JOBSEEKER", "ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/applications/*/status")
                    .hasAnyRole("EMPLOYER", "ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/applications/*")
                    .hasAnyRole("JOBSEEKER", "ADMIN")

                // Block direct static resume access (use /api/resumes/{id}/view with JWT + ownership checks)
                .requestMatchers("/uploads/**").denyAll()

                // Everything else requires authentication
                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toList();

        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}

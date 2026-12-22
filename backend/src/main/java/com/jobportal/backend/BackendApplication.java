package com.jobportal.backend;

import java.util.List;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.core.env.ConfigurableEnvironment;

@SpringBootApplication
public class BackendApplication {

    private static final List<String> REQUIRED_DB_VARS =
            List.of("DB_HOST", "DB_USERNAME", "DB_PASSWORD");

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(BackendApplication.class);
        app.addInitializers(ctx -> validateDatabaseEnv(ctx.getEnvironment()));
        app.run(args);
    }

    static void validateDatabaseEnv(ConfigurableEnvironment env) {
        List<String> missing = REQUIRED_DB_VARS.stream()
                .filter(name -> {
                    String value = env.getProperty(name);
                    return value == null || value.isBlank();
                })
                .toList();

        if (!missing.isEmpty()) {
            throw new IllegalStateException(
                    "Missing required database environment variables: "
                            + String.join(", ", missing));
        }
    }
}

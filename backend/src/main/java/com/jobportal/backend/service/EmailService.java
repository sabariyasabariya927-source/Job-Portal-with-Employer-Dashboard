
package com.jobportal.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.io.IOException;
import java.time.Duration;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    @Value("${RESEND_API_KEY:}")
    private String resendApiKey;

    @Value("${app.backend-url:https://job-portal-backend-932n.onrender.com}")
    private String backendUrl;

    @Value("${app.frontend-url:https://magenta-platypus-752473.netlify.app}")
    private String frontendUrl;

    @Value("${app.mail-from:Job Portal <onboarding@resend.dev>}")
    private String mailFrom;

    private final HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public void sendVerificationEmail(String email, String token) {

        String link = backendUrl + "/api/users/verify?token=" + token;

        String message = "Welcome to Job Portal!\n\n"
                + "Please click the link below to verify your email:\n\n"
                + link
                + "\n\nAfter verification, you can login to your account.";

        sendEmail(email, "Verify your Job Portal Account", message);
    }

    public void sendPasswordResetEmail(String email, String token) {

        String link = frontendUrl + "/reset-password?token=" + token;

        String message = "Password Reset Request\n\n"
                + "Click the link below to reset your Job Portal password:\n\n"
                + link
                + "\n\nThis link expires in 15 minutes."
                + "\n\nIf you did not request this, ignore this email.";

        sendEmail(email, "Reset Your Job Portal Password", message);
    }

    private void sendEmail(String email, String subject, String message) {

        if (resendApiKey == null || resendApiKey.isBlank()) {
            throw new RuntimeException("RESEND_API_KEY is not configured");
        }

        String body = "{"
                + "\"from\":\"" + escapeJson(mailFrom) + "\","
                + "\"to\":[\"" + escapeJson(email) + "\"],"
                + "\"subject\":\"" + escapeJson(subject) + "\","
                + "\"text\":\"" + escapeJson(message) + "\""
                + "}";

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://api.resend.com/emails"))
                .timeout(Duration.ofSeconds(20))
                .header("Authorization", "Bearer " + resendApiKey)
                .header("Content-Type", "application/json")
                .header("User-Agent", "JobPortal/1.0")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();

        try {
            HttpResponse<String> response = client.send(
                    request,
                    HttpResponse.BodyHandlers.ofString()
            );

            log.info("Resend HTTP Status: {}", response.statusCode());

            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new RuntimeException(
                        "Resend error: " + response.body());
            }

        } catch (IOException e) {
            throw new RuntimeException(
                    "Email sending failed: " + e.getMessage(), e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new RuntimeException(
                    "Email sending interrupted", e);
        }
    }

    private String escapeJson(String value) {
        return value.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r");
    }
}


package com.jobportal.backend.controller;

import java.time.LocalDateTime;
import java.net.URI;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.jobportal.backend.entity.Employer;
import com.jobportal.backend.entity.JobSeeker;
import com.jobportal.backend.entity.User;
import com.jobportal.backend.repository.UserRepository;
import com.jobportal.backend.security.AuthPrincipal;
import com.jobportal.backend.security.JwtService;
import com.jobportal.backend.security.SecurityUtils;
import com.jobportal.backend.service.EmailService;
import com.jobportal.backend.service.EmployerService;
import com.jobportal.backend.service.JobSeekerService;
import com.jobportal.backend.service.PasswordService;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private static final Logger log = LoggerFactory.getLogger(UserController.class);

    @Value("${app.frontend-url:https://magenta-platypus-752473.netlify.app}")
    private String frontendUrl;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EmailService emailService;

    @Autowired
    private PasswordService passwordService;

    @Autowired
    private JobSeekerService jobSeekerService;

    @Autowired
    private EmployerService employerService;

    @Autowired
    private JwtService jwtService;

    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@RequestBody User user) {

        if (user.getName() == null || user.getName().trim().isEmpty()
                || user.getEmail() == null || user.getEmail().trim().isEmpty()
                || user.getPassword() == null || user.getPassword().isEmpty()) {

            return ResponseEntity.badRequest().body(
                    Map.of("success", false,
                            "message", "Please enter your name, email address, and password."));
        }

        String name = user.getName().trim();
        String email = user.getEmail().trim().toLowerCase();

        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            return ResponseEntity.badRequest().body(
                    Map.of("success", false,
                            "message", "Please enter a valid email address."));
        }

        if (user.getPassword().length() < 8) {
            return ResponseEntity.badRequest().body(
                    Map.of("success", false,
                            "message", "Password must be at least 8 characters long."));
        }

        Optional<User> existingUser = userRepository.findByEmail(email);

        if (existingUser.isPresent()) {
            User existing = existingUser.get();
            if (existing.isVerified()) {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(
                        Map.of("success", false,
                                "alreadyVerified", true,
                                "message", "An account with this email already exists. Please log in."));
            }
            return ResponseEntity.status(HttpStatus.CONFLICT).body(
                    Map.of("success", false,
                            "needsVerification", true,
                            "message", "This email is already registered and waiting for verification. You can resend the verification link below."));
        }

        user.setName(name);
        user.setEmail(email);

        String role = user.getRole();

        if (role == null || role.trim().isEmpty()) {
            user.setRole("JOBSEEKER");
        } else {
            role = role.trim().toUpperCase();
            if (role.equals("JOB_SEEKER")) {
                role = "JOBSEEKER";
            }

            if (!role.equals("JOBSEEKER") && !role.equals("EMPLOYER")) {
                return ResponseEntity.badRequest().body(
                        Map.of("success", false,
                                "message", "Please select either Job Seeker or Employer."));
            }

            user.setRole(role);
        }

        user.setPassword(passwordService.encode(user.getPassword()));
        user.setVerified(false);
        user.setVerificationToken(UUID.randomUUID().toString());

        User savedUser = userRepository.save(user);

        try {
            jobSeekerService.ensureJobSeekerProfile(savedUser);
            employerService.ensureEmployerProfile(savedUser);
        } catch (Exception e) {
            log.warn("Role profile creation deferred for user {}: {}", savedUser.getId(), e.getMessage());
        }

        boolean emailSent = false;
        try {
            emailService.sendVerificationEmail(
                    savedUser.getEmail(),
                    savedUser.getVerificationToken());
            emailSent = true;
        } catch (Exception e) {
            log.warn("Verification email delivery failed for user {}: {}", savedUser.getId(), e.getMessage());
        }

        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("verified", false);
        response.put("emailSent", emailSent);
        response.put("needsVerification", true);
        if (emailSent) {
            response.put("message",
                    "Account created! We sent a verification link to your email. Please check your inbox and spam folder to verify your account before logging in.");
        } else {
            response.put("message",
                    "Your account has been created safely, but we could not deliver the verification email right now. Your account is still pending verification — you can resend the verification link below or ask an administrator to verify your account.");
        }

        return ResponseEntity.ok(response);
    }

    @PostMapping("/resend-verification")
    public ResponseEntity<?> resendVerification(@RequestBody Map<String, String> data) {
        String email = data.get("email");
        if (email == null || email.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(
                    Map.of("success", false,
                            "message", "Please enter your email address."));
        }

        Optional<User> existingUser = userRepository.findByEmail(email.trim().toLowerCase());

        if (existingUser.isEmpty()) {
            return ResponseEntity.ok(
                    Map.of("success", true,
                            "emailSent", false,
                            "message", "If an unverified account exists for this email, a verification link has been sent."));
        }

        User user = existingUser.get();
        if (user.isVerified()) {
            return ResponseEntity.ok(
                    Map.of("success", true,
                            "alreadyVerified", true,
                            "emailSent", false,
                            "message", "Your email is already verified. You can log in now."));
        }

        if (user.getVerificationToken() == null || user.getVerificationToken().isBlank()) {
            user.setVerificationToken(UUID.randomUUID().toString());
            userRepository.save(user);
        }

        try {
            emailService.sendVerificationEmail(user.getEmail(), user.getVerificationToken());
            return ResponseEntity.ok(
                    Map.of("success", true,
                            "emailSent", true,
                            "message", "A new verification link has been sent. Please check your inbox and spam folder."));
        } catch (Exception e) {
            log.warn("Resend verification failed for user {}: {}", user.getId(), e.getMessage());
            return ResponseEntity.ok(
                    Map.of("success", false,
                            "emailSent", false,
                            "needsVerification", true,
                            "message", "We could not deliver the verification email right now. Please try again in a few minutes or ask an administrator to verify your account."));
        }
    }

    @PatchMapping("/{id}/verify")
    public ResponseEntity<?> verifyUserByAdmin(@PathVariable Integer id) {
        Optional<User> existingUser = userRepository.findById(id);
        if (existingUser.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(
                    Map.of("success", false,
                            "message", "User not found."));
        }

        User user = existingUser.get();
        user.setVerified(true);
        user.setVerificationToken(null);
        userRepository.save(user);

        try {
            jobSeekerService.ensureJobSeekerProfile(user);
            employerService.ensureEmployerProfile(user);
        } catch (Exception e) {
            log.warn("Role profile creation deferred during admin verify for user {}: {}", user.getId(), e.getMessage());
        }

        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("message", "User account verified successfully.");
        response.put("user", safeUserDetails(user));
        return ResponseEntity.ok(response);
    }

    @GetMapping("/verify")
    public ResponseEntity<?> verifyEmail(@RequestParam String token) {

        Optional<User> existingUser =
                userRepository.findByVerificationToken(token);

        if (existingUser.isEmpty()) {
            return ResponseEntity.status(HttpStatus.FOUND)
                    .location(URI.create(frontendUrl + "/?verified=invalid"))
                    .build();
        }

        User user = existingUser.get();
        user.setVerified(true);
        user.setVerificationToken(null);
        userRepository.save(user);

        try {
            jobSeekerService.ensureJobSeekerProfile(user);
            employerService.ensureEmployerProfile(user);
        } catch (Exception e) {
            log.warn("Role profile creation deferred during verify for user {}: {}", user.getId(), e.getMessage());
        }

        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(frontendUrl + "/?verified=true"))
                .build();
    }

    @GetMapping
    public List<Map<String, Object>> getAllUsers() {

        return userRepository.findAll()
                .stream()
                .map(this::safeUserDetails)
                .toList();
    }

    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser() {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Please log in to continue."));
        }
        Optional<User> existing = userRepository.findById(principal.getUserId());
        if (existing.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("success", false, "message", "User not found."));
        }
        User user = existing.get();
        Map<String, Object> data = safeUserDetails(user);
        if ("JOBSEEKER".equalsIgnoreCase(user.getRole())) {
            jobSeekerService.getJobSeekerByUserId(user.getId().longValue())
                    .ifPresent(s -> data.put("seekerID", s.getSeekerID()));
        } else if ("EMPLOYER".equalsIgnoreCase(user.getRole())) {
            employerService.getEmployerByUserId(user.getId().longValue())
                    .ifPresent(e -> data.put("employerID", e.getEmployerID()));
        }
        return ResponseEntity.ok(data);
    }

    @GetMapping("/{email}")
    public ResponseEntity<?> getUserByEmail(
            @PathVariable String email) {

        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null
                || (!principal.isAdmin() && !principal.getEmail().equalsIgnoreCase(email.trim()))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(
                    Map.of("success", false,
                            "message", "You do not have permission to view this account."));
        }

        Optional<User> existingUser =
                userRepository.findByEmail(email.trim().toLowerCase());

        if (existingUser.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(
                    Map.of("success", false,
                            "message", "User not found"));
        }

        return ResponseEntity.ok(
                safeUserDetails(existingUser.get()));
    }

    @PostMapping("/login")
    public ResponseEntity<?> loginUser(@RequestBody User user) {

        if (user.getEmail() == null || user.getPassword() == null
                || user.getEmail().trim().isEmpty()
                || user.getPassword().isEmpty()) {

            return ResponseEntity.badRequest().body(
                    Map.of("success", false,
                            "message", "Email and password are required"));
        }

        String email = user.getEmail().trim().toLowerCase();

        Optional<User> existingUser =
                userRepository.findByEmail(email);

        if (existingUser.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    Map.of("success", false,
                            "message", "Invalid email or password"));
        }

        User foundUser = existingUser.get();

        boolean passwordMatch = passwordService.matches(
                user.getPassword(),
                foundUser.getPassword());

        if (!passwordMatch) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    Map.of("success", false,
                            "message", "Invalid email or password"));
        }

        if (!foundUser.isVerified()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(
                    Map.of("success", false,
                            "needsVerification", true,
                            "email", foundUser.getEmail(),
                            "message", "Please verify your email before logging in. You can resend the verification link below or ask an administrator to verify your account."));
        }

        if (!passwordService.isEncoded(foundUser.getPassword())) {
            foundUser.setPassword(
                    passwordService.encode(user.getPassword()));

            userRepository.save(foundUser);
        }

        JobSeeker seekerProfile = null;
        if ("JOBSEEKER".equalsIgnoreCase(foundUser.getRole())) {
            try {
                seekerProfile = jobSeekerService.ensureJobSeekerProfile(foundUser);
            } catch (Exception e) {
                log.warn("Unable to ensure JobSeeker profile on login for user {}: {}", foundUser.getId(), e.getMessage());
            }
        }

        Employer employerProfile = null;
        if ("EMPLOYER".equalsIgnoreCase(foundUser.getRole())) {
            try {
                employerProfile = employerService.ensureEmployerProfile(foundUser);
            } catch (Exception e) {
                log.warn("Unable to ensure Employer profile on login for user {}: {}", foundUser.getId(), e.getMessage());
            }
        }

        Long profileId = null;
        if (seekerProfile != null) {
            profileId = seekerProfile.getSeekerID();
        } else if (employerProfile != null) {
            profileId = employerProfile.getEmployerID();
        }

        String token = jwtService.generateToken(
                foundUser.getId(),
                foundUser.getEmail(),
                foundUser.getRole(),
                profileId);

        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("message", "Login successful");
        response.put("role", foundUser.getRole());
        response.put("userId", foundUser.getId());
        response.put("name", foundUser.getName());
        response.put("email", foundUser.getEmail());
        response.put("token", token);
        if (seekerProfile != null) {
            response.put("seekerID", seekerProfile.getSeekerID());
        }
        if (employerProfile != null) {
            response.put("employerID", employerProfile.getEmployerID());
        }

        return ResponseEntity.ok(response);
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(
            @RequestBody Map<String, String> data) {

        String email = data.get("email");

        if (email == null || email.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(
                    Map.of("success", false,
                            "message", "Email is required"));
        }

        Optional<User> existingUser =
                userRepository.findByEmail(email.trim().toLowerCase());

        if (existingUser.isPresent()
                && existingUser.get().isVerified()) {

            User user = existingUser.get();

            String token = UUID.randomUUID().toString();

            user.setPasswordResetToken(token);
            user.setPasswordResetExpiry(
                    LocalDateTime.now().plusMinutes(15));

            userRepository.save(user);

            try {
                emailService.sendPasswordResetEmail(
                        user.getEmail(), token);

            } catch (Exception e) {
                log.warn("Password reset email failed for user {}: {}", user.getId(), e.getMessage());

                user.setPasswordResetToken(null);
                user.setPasswordResetExpiry(null);

                userRepository.save(user);

                return ResponseEntity.ok(
                        Map.of("success", false,
                                "emailSent", false,
                                "message", "We could not deliver the password reset email right now. Please try again in a few minutes or contact support."));
            }
        }

        return ResponseEntity.ok(
                Map.of("success", true,
                        "message",
                        "If the account exists, a reset email will be sent."));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(
            @RequestBody Map<String, String> data) {

        String token = data.get("token");
        String newPassword = data.get("newPassword");

        if (token == null || newPassword == null
                || newPassword.length() < 8) {

            return ResponseEntity.badRequest().body(
                    Map.of("success", false,
                            "message", "Valid token and password of at least 8 characters are required"));
        }

        Optional<User> existingUser =
                userRepository.findByPasswordResetToken(token);

        if (existingUser.isEmpty()) {
            return ResponseEntity.badRequest().body(
                    Map.of("success", false,
                            "message", "Invalid reset link"));
        }

        User user = existingUser.get();

        if (user.getPasswordResetExpiry() == null
                || user.getPasswordResetExpiry().isBefore(
                        LocalDateTime.now())) {

            return ResponseEntity.badRequest().body(
                    Map.of("success", false,
                            "message", "Reset link expired. Request a new link."));
        }

        user.setPassword(passwordService.encode(newPassword));
        user.setPasswordResetToken(null);
        user.setPasswordResetExpiry(null);

        userRepository.save(user);

        return ResponseEntity.ok(
                Map.of("success", true,
                        "message", "Password reset successful. Please login."));
    }

    @PostMapping("/change-password")
    public ResponseEntity<?> changePassword(@RequestBody Map<String, String> data) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Please log in to continue."));
        }

        String currentPassword = data != null ? data.get("currentPassword") : null;
        String newPassword = data != null ? data.get("newPassword") : null;

        if (currentPassword == null || currentPassword.isEmpty()
                || newPassword == null || newPassword.length() < 8) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false,
                            "message", "Current password and a new password of at least 8 characters are required."));
        }

        if (currentPassword.equals(newPassword)) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false,
                            "message", "New password must be different from your current password."));
        }

        Optional<User> existing = userRepository.findById(principal.getUserId());
        if (existing.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("success", false, "message", "User not found."));
        }

        User user = existing.get();
        if (!passwordService.matches(currentPassword, user.getPassword())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Current password is incorrect."));
        }

        user.setPassword(passwordService.encode(newPassword));
        userRepository.save(user);

        return ResponseEntity.ok(
                Map.of("success", true, "message", "Password updated successfully."));
    }

    private Map<String, Object> safeUserDetails(User user) {

        Map<String, Object> data = new HashMap<>();

        data.put("id", user.getId());
        data.put("name", user.getName());
        data.put("email", user.getEmail());
        data.put("role", user.getRole());
        data.put("verified", user.isVerified());

        return data;
    }
}
